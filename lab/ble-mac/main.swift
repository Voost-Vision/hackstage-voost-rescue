import AppKit
import CoreBluetooth
import CryptoKit
import Darwin
import Foundation

private let serviceID = CBUUID(string: "db714d70-4c12-4aa9-bcd1-60ce441a0de7")
private let writeID = CBUUID(string: "db714d71-4c12-4aa9-bcd1-60ce441a0de7")
private let notifyID = CBUUID(string: "db714d72-4c12-4aa9-bcd1-60ce441a0de7")

private struct Slot {
    let key = SymmetricKey(size: .bits256)
    let exercise = SymmetricKey(size: .bits128).withUnsafeBytes { Data($0) }

    func packet(_ message: Int32) throws -> Data {
        let kind = message < 2 ? "alert" : "reply"
        let aad = Data("v1/\(kind)/\(message & 1)".utf8)
        let state: UInt8 = message < 2 ? 2 : (message < 4 ? 0 : 1)
        let body = exercise + Data([1, state])
        let box = try AES.GCM.seal(body, using: key, authenticating: aad)
        guard let bytes = box.combined, bytes.count == 46 else { throw Failure.packet }
        return bytes.base64EncodedData()
    }
}

private enum Phase: Int {
    case boot, scan, connect, service, characteristics, mask, subscribe, register, exchange, sample
}

private enum Failure: Int, Error {
    case success, timeout, denied, poweredOff, unsupported, disconnected, gatt, packet, reset
}

private func readDBM(_ value: NSNumber) -> Int {
    let dbm = value.intValue
    return (-127...20).contains(dbm) ? dbm : 127
}

private final class Lab: NSObject, NSApplicationDelegate, CBCentralManagerDelegate, CBPeripheralDelegate {
    let file: FileHandle
    let limit: Int32
    let picks: [Int32]
    var round = 0
    var slots = [Slot(), Slot()]
    var trial = Hop()
    var start = DispatchTime.now()
    var phase = Phase.boot
    var scanRSSI = 127, linkRSSI = 127, mask = -1
    var pendingSample: Int?
    var measured: Int32 = -1
    let clock = DispatchSource.makeTimerSource(queue: .main)
    var manager: CBCentralManager!
    var peer: CBPeripheral?
    var input: CBCharacteristic?
    var output: CBCharacteristic?

    init(file: FileHandle, limit: Int32, picks: [Int32]) {
        self.file = file
        self.limit = limit
        self.picks = picks
    }

    var now: Int32 {
        Int32(clamping: (DispatchTime.now().uptimeNanoseconds - start.uptimeNanoseconds) / 1_000_000)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        start = .now()
        hop_reset(&trial, picks[0], limit)
        clock.schedule(deadline: .now(), repeating: .milliseconds(20))
        clock.setEventHandler { [weak self] in self?.tick() }
        clock.resume()
        manager = CBCentralManager(delegate: self, queue: .main)
    }

    func tick() {
        if phase == .sample {
            if now - measured >= 400 { finish(.success) }
        } else if now >= limit {
            finish(.timeout)
        } else if phase == .exchange {
            pump()
        }
    }

    func active() -> Bool {
        if phase == .sample { return false }
        if now < limit { return true }
        finish(.timeout)
        return false
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        switch central.state {
        case .poweredOn:
            guard phase == .boot, active() else { return }
            phase = .scan
            central.scanForPeripherals(withServices: [serviceID], options: nil)
        case .unauthorized: finish(.denied)
        case .poweredOff: finish(.poweredOff)
        case .unsupported: finish(.unsupported)
        default:
            if phase != .boot { finish(.reset) }
        }
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData: [String: Any], rssi RSSI: NSNumber) {
        guard phase == .scan, active(),
              (advertisementData[CBAdvertisementDataIsConnectable] as? NSNumber)?.boolValue != false
        else { return }
        central.stopScan()
        scanRSSI = readDBM(RSSI)
        phase = .connect
        peer = peripheral
        peripheral.delegate = self
        central.connect(peripheral, options: nil)
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard peer === peripheral, phase == .connect, active() else { return }
        phase = .service
        peripheral.discoverServices([serviceID])
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral,
                        error: Error?) {
        if peer === peripheral { finish(.disconnected) }
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral,
                        error: Error?) {
        if peer === peripheral { finish(.disconnected) }
    }

    func peripheral(_ p: CBPeripheral, didDiscoverServices error: Error?) {
        guard p === peer, phase == .service, active() else { return }
        guard error == nil, let service = p.services?.first(where: { $0.uuid == serviceID })
        else { return finish(.gatt) }
        phase = .characteristics
        p.discoverCharacteristics([writeID, notifyID], for: service)
    }

    func peripheral(_ p: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard p === peer, phase == .characteristics, service.uuid == serviceID, active() else { return }
        guard error == nil, let chars = service.characteristics,
              let tx = chars.first(where: { $0.uuid == writeID }),
              let rx = chars.first(where: { $0.uuid == notifyID }),
              tx.properties.contains([.read, .write]), rx.properties.contains(.notify),
              p.maximumWriteValueLength(for: .withResponse) >= 18
        else { return finish(.gatt) }
        input = tx
        output = rx
        phase = .mask
        p.readValue(for: tx)
    }

    func peripheral(_ p: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard p === peer, active() else { return }
        if phase == .mask && c === input {
            guard error == nil, let data = c.value, data.count == 1, let flags = data.first,
                  flags & 1 == 1, flags <= 7, let rx = output else { return finish(.gatt) }
            mask = Int(flags)
            phase = .subscribe
            p.setNotifyValue(true, for: rx)
        } else if phase == .exchange && c === output {
            guard error == nil, let data = c.value, c.isNotifying else { return finish(.gatt) }
            let ms = now
            data.withUnsafeBytes { bytes in
                hop_notification(&trial, bytes.bindMemory(to: UInt8.self).baseAddress, bytes.count, ms)
            }
            pump()
        }
    }

    func peripheral(_ p: CBPeripheral, didUpdateNotificationStateFor c: CBCharacteristic, error: Error?) {
        guard p === peer, c === output, active() else { return }
        guard error == nil, c.isNotifying, let tx = input else { return finish(.gatt) }
        guard phase == .subscribe else { return }
        phase = .register
        p.writeValue(Data([0xf0, 4]), for: tx, type: .withResponse)
    }

    func peripheral(_ p: CBPeripheral, didWriteValueFor c: CBCharacteristic, error: Error?) {
        guard p === peer, c === input, active() else { return }
        guard error == nil else { return finish(.gatt) }
        if phase == .register {
            phase = .exchange
            let ms = now
            hop_ready(&trial, ms)
        } else if phase != .exchange || !hop_written(&trial) {
            return finish(.gatt)
        }
        pump()
    }

    func pump() {
        guard phase == .exchange, active(), let p = peer, let tx = input, !trial.busy else { return }
        if hop_complete(&trial) {
            measured = now
            phase = .sample
            // CoreBluetooth doesn't tag RSSI callbacks. Never overlap two reads,
            // even when an older round's optional 400 ms window has expired.
            guard pendingSample == nil else { return finish(.success) }
            pendingSample = round
            p.readRSSI()
            return
        }
        let ms = now
        let message = hop_next(&trial, ms)
        if message >= 0 {
            guard let packet = try? slots[Int(message & 1)].packet(message) else { return finish(.packet) }
            let issue = now
            guard issue < limit else { return finish(.timeout) }
            let queued = packet.withUnsafeBytes { bytes in
                hop_queue(&trial, message, bytes.bindMemory(to: UInt8.self).baseAddress, bytes.count, issue)
            }
            if !queued { return finish(.packet) }
        }
        var part = [UInt8](repeating: 0, count: 18)
        if hop_write(&trial, &part) {
            p.writeValue(Data(part), for: tx, type: .withResponse)
        }
    }

    func peripheral(_ p: CBPeripheral, didReadRSSI RSSI: NSNumber, error: Error?) {
        guard p === peer else { return }
        let owner = pendingSample
        pendingSample = nil
        guard phase == .sample, owner == round else { return }
        if error == nil { linkRSSI = readDBM(RSSI) }
        finish(.success)
    }

    func record(_ result: Failure) throws {
        let pick = picks[round]
        let deskA = hop_arrived(&trial, 0), deskB = hop_arrived(&trial, 1)
        let receiptA = hop_arrived(&trial, 2), receiptB = hop_arrived(&trial, 3)
        let takenA = hop_arrived(&trial, 4), takenB = hop_arrived(&trial, 5)
        let action = hop_sent(&trial, 4 + pick)
        let taken = max(takenA, takenB)
        func count(_ a: Int32, _ b: Int32) -> Int { (a >= 0 ? 1 : 0) + (b >= 0 ? 1 : 0) }
        let values: [String: Int] = [
            "round": round + 1, "warm": round == 0 ? 0 : 1, "pick": Int(pick),
            "result": result.rawValue, "phase": phase.rawValue, "timeout_ms": Int(limit),
            "observed_ms": Int(measured >= 0 ? measured : now), "link_ms": Int(trial.link),
            "mask": mask, "rssi_scan": scanRSSI, "rssi_link": linkRSSI,
            "sentA_ms": Int(hop_sent(&trial, 0)), "sentB_ms": Int(hop_sent(&trial, 1)),
            "deskA_ms": Int(deskA), "deskB_ms": Int(deskB),
            "receiptA_ms": Int(receiptA), "receiptB_ms": Int(receiptB),
            "action_ms": Int(action), "reaction_ms": action < 0 ? -1 : Int(action - max(receiptA, receiptB)),
            "takenA_ms": Int(takenA), "takenB_ms": Int(takenB),
            "return_ms": taken < 0 ? -1 : Int(taken - action),
            "cases": count(deskA, deskB), "receipts": count(receiptA, receiptB),
            "taken": count(takenA, takenB), "writes": Int(trial.written), "returns": Int(trial.returned),
            "rejected": Int(trial.rejected), "duplicates": Int(trial.duplicates)
        ]
        let row = try JSONSerialization.data(withJSONObject: values, options: [.sortedKeys])
        try file.write(contentsOf: row + Data([10]))
    }

    func finish(_ result: Failure) {
        // A disconnect during optional RSSI sampling cannot undo the five returns.
        let outcome: Failure = measured >= 0 ? .success : result
        do { try record(outcome) } catch { shutdown(2) }
        if result == .success && round + 1 < picks.count && peer?.state == .connected
            && output?.isNotifying == true {
            round += 1
            slots = [Slot(), Slot()]
            scanRSSI = 127
            linkRSSI = 127
            measured = -1
            start = .now()
            phase = .exchange
            hop_reset(&trial, picks[round], limit)
            hop_ready(&trial, 0)
            pump()
        } else {
            shutdown(outcome == .success && round + 1 == picks.count ? 0 : 1)
        }
    }

    func shutdown(_ status: Int32) -> Never {
        clock.cancel()
        if manager.state == .poweredOn {
            if manager.isScanning { manager.stopScan() }
            if let p = peer { manager.cancelPeripheralConnection(p) }
        }
        try? file.close()
        exit(status)
    }
}

private let args = CommandLine.arguments
guard (4...11).contains(args.count), let limit = Int32(args[2]), (1000...120000).contains(limit),
      args.dropFirst(3).allSatisfy({ $0 == "A" || $0 == "B" }) else { exit(2) }
private let picks: [Int32] = args.dropFirst(3).map { $0 == "A" ? 0 : 1 }
private let fd = Darwin.open(args[1], O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW, 0o600)
guard fd >= 0 else { exit(2) }
// Independent upper bound even if AppKit is blocked by a system dialog.
alarm(UInt32(picks.count * (Int(limit) + 400) / 1000 + 5))
private let lab = Lab(file: FileHandle(fileDescriptor: fd, closeOnDealloc: true), limit: limit, picks: picks)
private let app = NSApplication.shared
app.delegate = lab
app.run()
