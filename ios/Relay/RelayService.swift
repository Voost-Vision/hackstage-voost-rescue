import CoreBluetooth
import Foundation

/// AppDelegate owns one instance and calls start() only after opting in.
/// All callbacks and control operations use the main queue, independently of the web view.
@MainActor
final class RelayService: NSObject, @preconcurrency CBPeripheralManagerDelegate {
    private static let serviceID = CBUUID(string: "63c31e00-0b15-4f20-99e9-2b473c4e6300")
    private static let writeID = CBUUID(string: "63c31e01-0b15-4f20-99e9-2b473c4e6300")
    private static let notifyID = CBUUID(string: "63c31e02-0b15-4f20-99e9-2b473c4e6300")
    private static let restorationID = "voost.rescue.relay.ble.v1"

    var onAlert: ((Int, String) -> Void)?
    private let onStatus: (Int, Int, String) -> Void
    private var manager: CBPeripheralManager?
    private var adding: CBMutableService?
    private var notifications: CBMutableCharacteristic?
    private var startingAdvertisement = false
    private var retry: DispatchWorkItem?
    private var blocked = false
    private var router = RelayRouter()
    private var status = "disabled"

    init(onStatus: @escaping (Int, Int, String) -> Void) {
        self.onStatus = onStatus
        super.init()
    }

    func start() {
        if manager == nil {
            status = "dial"
            manager = CBPeripheralManager(delegate: self, queue: .main, options: [
                CBPeripheralManagerOptionRestoreIdentifierKey: Self.restorationID
            ])
        }
        report()
    }

    func stop() {
        guard let peripheral = manager else { return }
        if peripheral.state == .poweredOn {
            peripheral.stopAdvertising()
            peripheral.removeAllServices()
        }
        peripheral.delegate = nil
        manager = nil
        reset()
        report("disabled")
    }

    private func report(_ state: String? = nil) {
        if let state { status = state }
        let ready = status == "listen" && router.mask != 0
        onStatus(router.mask, router.forwarded, ready ? "ready" : status)
    }

    private func reset() {
        retry?.cancel()
        retry = nil
        adding = nil
        notifications = nil
        startingAdvertisement = false
        blocked = false
        router = RelayRouter()
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, willRestoreState dict: [String: Any]) {
        guard peripheral === manager else { return }
        reset()
        // Core Bluetooth can restore subscriptions, but it doesn't know our ports.
        // Never reconstruct a binding from the order of the restored subscribers.
        let services = dict[CBPeripheralManagerRestoredStateServicesKey] as? [CBMutableService]
        if let service = services?.first(where: { $0.uuid == Self.serviceID && $0.isPrimary }),
           let chars = service.characteristics, chars.count == 2,
           chars.contains(where: { $0.uuid == Self.writeID && $0.properties == .write }),
           let notify = chars.first(where: { $0.uuid == Self.notifyID && $0.properties == .notify }) {
            notifications = notify as? CBMutableCharacteristic
        }
        if peripheral.state == .poweredOn { publish(peripheral) }
    }

    func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) {
        guard peripheral === manager else { return }
        switch peripheral.state {
        case .poweredOn:
            publish(peripheral)
        case .unknown:
            report("dial")
        case .unauthorized:
            reset()
            report("permission")
        case .unsupported:
            reset()
            report("unsupported")
        case .poweredOff:
            reset()
            report("disabled")
        case .resetting:
            reset()
            report("retry")
        @unknown default:
            reset()
            report("unsupported")
        }
    }

    private func publish(_ peripheral: CBPeripheralManager) {
        guard adding == nil, !startingAdvertisement else { return }
        retry?.cancel()
        retry = nil
        if notifications == nil {
            // Dedicated manager. Discard incomplete restored services before adding one.
            if peripheral.isAdvertising { peripheral.stopAdvertising() }
            peripheral.removeAllServices()
            let service = CBMutableService(type: Self.serviceID, primary: true)
            service.characteristics = [
                CBMutableCharacteristic(type: Self.writeID, properties: .write,
                                        value: nil, permissions: .writeable),
                CBMutableCharacteristic(type: Self.notifyID, properties: .notify,
                                        value: nil, permissions: [])
            ]
            adding = service
            peripheral.add(service)
        } else if peripheral.isAdvertising {
            report("listen")
        } else {
            startingAdvertisement = true
            peripheral.startAdvertising([CBAdvertisementDataServiceUUIDsKey: [Self.serviceID]])
        }
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didAdd service: CBService, error: Error?) {
        guard peripheral === manager, let published = adding, service.uuid == published.uuid,
              peripheral.state == .poweredOn else { return }
        adding = nil
        guard error == nil,
              let notify = published.characteristics?.first(where: { $0.uuid == Self.notifyID })
                as? CBMutableCharacteristic else {
            retryPublication()
            return
        }
        notifications = notify
        publish(peripheral)
    }

    func peripheralManagerDidStartAdvertising(_ peripheral: CBPeripheralManager, error: Error?) {
        guard peripheral === manager, startingAdvertisement, peripheral.state == .poweredOn else { return }
        startingAdvertisement = false
        if error != nil { retryPublication() } else { report("listen") }
    }

    private func retryPublication() {
        let work = DispatchWorkItem { [weak self] in
            guard let self, let peripheral = self.manager, peripheral.state == .poweredOn else { return }
            self.publish(peripheral)
        }
        retry = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 3, execute: work)
        report("retry")
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, central: CBCentral,
                           didSubscribeTo characteristic: CBCharacteristic) {
        guard peripheral === manager, characteristic.uuid == Self.notifyID else { return }
        // A fresh subscription always needs a new role, even for the same central.
        router.disconnect(central.identifier)
        report()
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, central: CBCentral,
                           didUnsubscribeFrom characteristic: CBCharacteristic) {
        guard peripheral === manager, characteristic.uuid == Self.notifyID else { return }
        router.disconnect(central.identifier)
        report()
    }

    func peripheralManager(_ peripheral: CBPeripheralManager, didReceiveWrite requests: [CBATTRequest]) {
        guard peripheral === manager, let first = requests.first else { return }
        // ATT expects one response for the batch. Our contract uses one write per fragment.
        guard requests.count == 1 else {
            for request in requests { router.cancelAssembly(from: request.central.identifier) }
            peripheral.respond(to: first, withResult: .requestNotSupported)
            return
        }
        let oldMask = router.mask
        let oldCount = router.forwarded
        let result = accept(first)
        peripheral.respond(to: first, withResult: result)
        if result == .success && !blocked { drain(peripheral) }
        if oldMask != router.mask || oldCount != router.forwarded { report() }
    }

    private func accept(_ request: CBATTRequest) -> CBATTError.Code {
        let peer = request.central.identifier
        guard request.offset == 0 else {
            router.cancelAssembly(from: peer)
            return .invalidOffset
        }
        guard request.characteristic.uuid == Self.writeID,
              let data = request.value, let subscribers = notifications?.subscribedCentrals,
              subscribers.contains(where: { $0.identifier == peer && $0.maximumUpdateValueLength >= 18 }) else {
            router.cancelAssembly(from: peer)
            return .writeNotPermitted
        }
        router.retainSubscribers(Set(subscribers.map { $0.identifier }))
        switch router.write(data, from: peer, submit: onAlert) {
        case .accepted: return .success
        case .invalidLength: return .invalidAttributeValueLength
        case .invalidFrame: return .invalidPdu
        case .denied: return .writeNotPermitted
        case .full: return .insufficientResources
        }
    }

    func reply(slot: Int, packet: String) {
        guard let peripheral = manager, peripheral.state == .poweredOn,
              router.enqueueReply(slot: slot, packet: packet) else { return }
        if !blocked { drain(peripheral) }
        report()
    }

    func peripheralManagerIsReady(toUpdateSubscribers peripheral: CBPeripheralManager) {
        guard peripheral === manager, blocked else { return }
        drain(peripheral)
        report()
    }

    private func drain(_ peripheral: CBPeripheralManager) {
        guard let notifications else { return }
        let subscribers = notifications.subscribedCentrals ?? []
        router.retainSubscribers(Set(subscribers.map { $0.identifier }))
        blocked = !router.drain { peer, frame in
            guard let target = subscribers.first(where: { $0.identifier == peer }) else { return false }
            return peripheral.updateValue(frame, for: notifications, onSubscribedCentrals: [target])
        }
    }
}
