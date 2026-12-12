import CoreBluetooth
import Foundation

/// All calls and delegate callbacks run on the main queue.
final class RelayCentral: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    private static let serviceID = CBUUID(string: "63c31e00-0b15-4f20-99e9-2b473c4e6300")
    private static let writeID = CBUUID(string: "63c31e01-0b15-4f20-99e9-2b473c4e6300")
    private static let notifyID = CBUUID(string: "63c31e02-0b15-4f20-99e9-2b473c4e6300")

    var onLink: ((Int, String) -> Void)?
    var onFrame: ((Int, Int, String) -> Void)?

    private var port: Int?
    private var manager: CBCentralManager?
    private var relay: CBPeripheral?
    private var writer: CBCharacteristic?
    private var reader: CBCharacteristic?
    private var channel: Channel?
    private var timer: DispatchWorkItem?

    var permissionDenied: Bool { manager?.state == .unauthorized }

    func configure(_ role: Int) {
        let newPort = (0...2).contains(role) ? role : nil
        guard newPort != port else { return }
        close()
        port = newPort
        if port != nil { start() }
    }

    private func start() {
        guard port != nil else { return }
        onLink?(0, "dial")
        manager = CBCentralManager(delegate: self, queue: .main, options: [
            CBCentralManagerOptionShowPowerAlertKey: false
        ])
    }

    private func forgetConnection() {
        timer?.cancel()
        timer = nil
        relay?.delegate = nil
        relay = nil
        writer = nil
        reader = nil
        channel = nil
    }

    private func close() {
        let previous = relay
        forgetConnection()
        manager?.delegate = nil
        if let manager, manager.state == .poweredOn {
            manager.stopScan()
            if let previous { manager.cancelPeripheralConnection(previous) }
        }
        manager = nil
    }

    private func retry() {
        close()
        onLink?(0, "retry")
        let work = DispatchWorkItem { [weak self] in self?.start() }
        timer = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 2, execute: work)
    }

    // CoreBluetooth does not time out a pending connect. Also bound GATT setup
    // and each write so a lost callback cannot block all subsequent requests.
    private func setTimeout(_ seconds: Int) {
        timer?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.retry() }
        timer = work
        DispatchQueue.main.asyncAfter(deadline: .now() + .seconds(seconds), execute: work)
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        guard central === manager else { return }
        if central.state != .poweredOn { forgetConnection() }
        switch central.state {
        case .poweredOn:
            guard relay == nil else { return }
            onLink?(0, "dial")
            central.scanForPeripherals(withServices: [Self.serviceID])
        case .poweredOff: onLink?(0, "disabled")
        case .unauthorized: onLink?(0, "permission")
        case .unsupported: onLink?(0, "unsupported")
        case .resetting, .unknown: onLink?(0, "retry")
        @unknown default: onLink?(0, "unsupported")
        }
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData: [String: Any], rssi RSSI: NSNumber) {
        guard central === manager, central.state == .poweredOn, relay == nil else { return }
        central.stopScan()
        relay = peripheral
        peripheral.delegate = self
        setTimeout(12)
        central.connect(peripheral)
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral,
                        error: Error?) {
        guard central === manager, peripheral === relay else { return }
        retry()
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral,
                        error: Error?) {
        guard central === manager, peripheral === relay else { return }
        retry()
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard central === manager, peripheral === relay else { return }
        setTimeout(12)
        peripheral.discoverServices([Self.serviceID])
    }

    func peripheral(_ peripheral: CBPeripheral, didModifyServices invalidatedServices: [CBService]) {
        guard peripheral === relay, invalidatedServices.contains(where: { $0.uuid == Self.serviceID })
        else { return }
        retry()
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard peripheral === relay else { return }
        guard error == nil, let service = peripheral.services?.first(where: { $0.uuid == Self.serviceID })
        else { return retry() }
        peripheral.discoverCharacteristics([Self.writeID, Self.notifyID], for: service)
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService,
                    error: Error?) {
        guard peripheral === relay, service.uuid == Self.serviceID else { return }
        guard error == nil,
              let tx = service.characteristics?.first(where: { $0.uuid == Self.writeID }),
              let rx = service.characteristics?.first(where: { $0.uuid == Self.notifyID }),
              tx.properties.contains(.write), rx.properties.contains(.notify),
              peripheral.maximumWriteValueLength(for: .withResponse) >= 18
        else { return retry() }
        writer = tx
        reader = rx
        peripheral.setNotifyValue(true, for: rx)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic,
                    error: Error?) {
        guard peripheral === relay, characteristic === reader else { return }
        guard error == nil, characteristic.isNotifying, let port else { return retry() }
        guard channel == nil else { return }
        channel = Channel(port: port)
        writeNext()
    }

    func send(port: Int, slot: Int, packet: String) {
        guard channel?.ready == true else { return }
        let idle = channel?.pendingWrite == nil
        channel?.enqueue(port: port, slot: slot, packet: packet)
        if idle { writeNext() }
    }

    private func writeNext() {
        guard let data = channel?.pendingWrite, let relay, let writer else { return }
        setTimeout(6)
        relay.writeValue(data, for: writer, type: .withResponse)
    }

    func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic,
                    error: Error?) {
        guard peripheral === relay, characteristic === writer, channel?.pendingWrite != nil else { return }
        guard error == nil else { return retry() }
        timer?.cancel()
        let registering = channel?.ready == false
        channel?.acknowledgeWrite()
        if registering, let port { onLink?(1 << port, "ready") }
        writeNext()
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic,
                    error: Error?) {
        guard peripheral === relay, characteristic === reader else { return }
        guard error == nil, let data = characteristic.value else { return retry() }
        if let port, let frame = channel?.receive(data) {
            onFrame?(port, frame.slot, frame.packet)
        }
    }
}
