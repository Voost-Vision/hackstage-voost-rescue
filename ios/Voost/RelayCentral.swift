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

    // Only the page knows whether to repeat an alert. Never schedule a send or
    // a handover here. Look for peers briefly while the current link still works.
    private struct Attempt {
        static let firstScan: TimeInterval = 6
        static let scanWindow = 4
        static let scanInterval: TimeInterval = 12

        let packet: String
        var lastSend: TimeInterval
        var nextScan: TimeInterval
        var visited: [UUID] = []
        var replies: [String] = []

        func priority(_ peer: CBPeripheral) -> Int {
            visited.firstIndex(of: peer.identifier) ?? -1
        }
    }

    private var attempt: Attempt?
    private var alternative: CBPeripheral?
    private var switchRequested = false
    private var scanExpiry: DispatchWorkItem?
    private let now: () -> TimeInterval
    private let schedule: (Int, DispatchWorkItem) -> Void

    init(now: @escaping () -> TimeInterval = { ProcessInfo.processInfo.systemUptime },
         schedule: @escaping (Int, DispatchWorkItem) -> Void = { seconds, work in
             DispatchQueue.main.asyncAfter(deadline: .now() + .seconds(seconds), execute: work)
         }) {
        self.now = now
        self.schedule = schedule
        super.init()
    }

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
        stopSearch()
        attempt = nil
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
        schedule(2, work)
    }

    // CoreBluetooth does not time out a pending connect. Also bound GATT setup
    // and each write so a lost callback cannot block all subsequent requests.
    private func setTimeout(_ seconds: Int) {
        timer?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.retry() }
        timer = work
        schedule(seconds, work)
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
        guard central === manager, central.state == .poweredOn else { return }
        if let relay {
            guard scanExpiry != nil, relay.identifier != peripheral.identifier, let attempt else { return }
            // Prefer an untried relay, then the least recently visited one.
            if let alternative, attempt.priority(alternative) <= attempt.priority(peripheral) { return }
            alternative = peripheral
            if attempt.priority(peripheral) == -1 { central.stopScan() }
            return
        }
        central.stopScan()
        connect(peripheral, using: central)
    }

    private func connect(_ peripheral: CBPeripheral, using central: CBCentralManager) {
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
        guard channel?.pendingWrite != nil else { return }
        // A slow link may never empty its write queue. Count a repeat of an
        // already validated request even while its fragments are in flight.
        let repeating = self.port == port && slot == port && attempt?.packet == packet
        if port != 2, idle || repeating { updateSearch(for: packet) }
        guard idle, !switchIfRequested() else { return }
        writeNext()
    }

    private func updateSearch(for packet: String) {
        guard let manager else { return }
        let time = now()
        guard var current = attempt, current.packet == packet,
              time - current.lastSend <= Double(Attempt.scanWindow) else {
            stopSearch()
            attempt = Attempt(packet: packet, lastSend: time, nextScan: time + Attempt.firstScan)
            return
        }
        current.lastSend = time
        if alternative != nil {
            switchRequested = true
        } else if time >= current.nextScan, scanExpiry == nil {
            current.nextScan = time + Attempt.scanInterval
            let expiry = DispatchWorkItem { [weak self] in self?.stopSearch() }
            scanExpiry = expiry
            manager.scanForPeripherals(withServices: [Self.serviceID])
            schedule(Attempt.scanWindow, expiry)
        }
        attempt = current
    }

    // Switch only between packets. A fresh registration makes the page
    // retry if the same alert is still active, without replaying a stale queue.
    private func switchIfRequested() -> Bool {
        guard switchRequested, let manager, let relay, let alternative, var current = attempt else {
            return false
        }
        current.visited.removeAll { $0 == relay.identifier }
        current.visited.append(relay.identifier)
        if current.visited.count > 8 { current.visited.removeFirst() }
        current.replies.removeAll()
        current.nextScan = now() + Attempt.firstScan
        forgetConnection()
        manager.cancelPeripheralConnection(relay)
        attempt = current
        connect(alternative, using: manager)
        onLink?(0, "retry")
        return true
    }

    private func stopSearch() {
        guard let scanExpiry else { return }
        scanExpiry.cancel()
        self.scanExpiry = nil
        alternative = nil
        switchRequested = false
        if manager?.state == .poweredOn { manager?.stopScan() }
    }

    /// Called only after the endpoint authenticates a reply to this alert,
    /// including a fresh reply that repeats an already displayed receipt.
    func confirmed(port: Int, packet: String) {
        guard self.port == port, attempt?.replies.contains(packet) == true else { return }
        stopSearch()
        attempt?.replies.removeAll()
        attempt?.visited.removeAll()
        attempt?.nextScan = now() + Attempt.scanInterval
    }

    private func writeNext() {
        guard let data = channel?.pendingWrite, let relay, let writer else { return }
        setTimeout(6)
        relay.writeValue(data, for: writer, type: .withResponse)
    }

    func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic,
                    error: Error?) {
        guard peripheral === relay, characteristic === writer, let written = channel?.pendingWrite else { return }
        guard error == nil else { return retry() }
        timer?.cancel()
        let registering = channel?.ready == false
        channel?.acknowledgeWrite()
        if registering, let port {
            onLink?(1 << port, "ready")
            return
        }
        if written[1] == 3, switchIfRequested() { return }
        writeNext()
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic,
                    error: Error?) {
        guard peripheral === relay, characteristic === reader else { return }
        guard error == nil, let data = characteristic.value else { return retry() }
        if let port, let frame = channel?.receive(data) {
            // Async validation can finish after a switch or an IP reply.
            // Only a recent frame from this BLE link can extend its lifetime.
            if attempt?.replies.count == 3 { attempt?.replies.removeFirst() }
            attempt?.replies.append(frame.packet)
            onFrame?(port, frame.slot, frame.packet)
        }
    }
}
