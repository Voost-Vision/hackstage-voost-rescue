import CoreBluetooth
import Foundation

@MainActor
@main
enum RelayChecks {
    static func main() {
        var status = (0, 0, "")
        let relay = RelayService { status = ($0, $1, $2) }
        precondition(CBPeripheralManager.current == nil)
        relay.start()
        let radio = CBPeripheralManager.current!
        relay.start()
        precondition(radio === CBPeripheralManager.current && !radio.restoreID.isEmpty)

        for (state, expected) in [(CBManagerState.unauthorized, "permission"),
                                  (.unsupported, "unsupported"), (.poweredOff, "disabled"),
                                  (.resetting, "retry")] {
            radio.state = state
            relay.peripheralManagerDidUpdateState(radio)
            precondition(status == (0, 0, expected) && radio.services.isEmpty)
        }
        radio.state = .poweredOn
        relay.peripheralManagerDidUpdateState(radio)
        relay.peripheralManagerDidUpdateState(radio)
        precondition(radio.services.count == 1 && radio.advertising.isEmpty)
        let service = radio.services[0]
        let suffix = "-0b15-4f20-99e9-2b473c4e6300"
        precondition(service.uuid.string == "63c31e00" + suffix && service.isPrimary)
        let write = service.characteristics![0]
        let notify = service.characteristics![1] as! CBMutableCharacteristic
        precondition(write.uuid.string == "63c31e01" + suffix && write.properties == .write)
        precondition(notify.uuid.string == "63c31e02" + suffix && notify.properties == .notify)
        relay.peripheralManager(radio, didAdd: service, error: nil)
        precondition(radio.advertising.count == 1 && radio.advertising[0].count == 1)
        precondition(radio.advertising[0][CBAdvertisementDataServiceUUIDsKey] as? [CBUUID] == [service.uuid])
        radio.isAdvertising = true
        relay.peripheralManagerDidStartAdvertising(radio, error: nil)
        precondition(status == (0, 0, "listen"))

        let peers = [CBCentral(), CBCentral(), CBCentral(), CBCentral()]
        func send(_ sender: Int, _ value: Data, _ expected: CBATTError.Code = .success,
                  offset: Int = 0) {
            let manager = CBPeripheralManager.current!
            let count = manager.replies.count
            let request = CBATTRequest(write, peers[sender], value, offset)
            relay.peripheralManager(manager, didReceiveWrite: [request])
            precondition(manager.replies.count == count + 1 && manager.replies.last == expected)
        }
        func register(_ port: Int) { send(port, Data([0xF0, UInt8(port)])) }
        func fragments(_ slot: UInt8, _ text: String) -> [Data] {
            let bytes = Array(text.utf8)
            precondition(bytes.count == 64)
            return (0..<4).map { index in
                var frame = Data([slot, UInt8(index)])
                frame.append(contentsOf: bytes[(16 * index)..<(16 * (index + 1))])
                return frame
            }
        }

        send(0, Data([0xF0, 0]), .writeNotPermitted)
        notify.subscribedCentrals = peers
        for port in 0...2 {
            relay.peripheralManager(radio, central: peers[port], didSubscribeTo: notify)
            register(port)
        }
        precondition(status == (7, 0, "ready"))

        // Optional single traversal for the local web endpoint test.
        let args = CommandLine.arguments
        if args.count == 4 {
            let input = fragments(UInt8(args[2])!, args[3])
            for frame in input { send(Int(args[1])!, frame) }
            precondition(radio.sent.map { $0.1 } == input && status.1 == 1)
            let target = radio.sent[0].0
            precondition(radio.sent.allSatisfy { $0.0 === target })
            let output = radio.sent.flatMap { $0.1.dropFirst(2) }
            print(peers.firstIndex(where: { $0 === target })!, input[0][0], String(decoding: output, as: UTF8.self))
            return
        }

        let a = fragments(0, String(repeating: "A", count: 62) + "==")
        let b = fragments(1, String(repeating: "+/", count: 31) + "==")
        send(0, a[0])
        relay.peripheralManager(radio, central: peers[0], didSubscribeTo: notify)
        send(0, a[1], .writeNotPermitted)
        register(0)
        send(0, a[1], .invalidPdu)
        register(0)
        send(3, Data([0xF0, 0]), .writeNotPermitted)
        send(0, Data([0xF0, 1]), .writeNotPermitted)
        send(3, Data([0xF0, 3]), .invalidPdu)
        send(0, b[0], .writeNotPermitted)
        send(3, a[0], .writeNotPermitted)
        send(0, Data([0]), .invalidAttributeValueLength)
        send(0, a[0])
        send(0, a[2], .invalidPdu)
        send(0, a[1], .invalidPdu)
        send(0, a[0])
        send(0, a[1], .invalidOffset, offset: 1)
        send(0, a[1], .invalidPdu)
        send(2, a[0])
        send(2, b[1], .invalidPdu)
        var bad = a[0]
        bad[2] = 0xff
        send(0, bad, .invalidPdu)
        for frame in a.prefix(3) { send(0, frame) }
        bad = a[3]
        bad[17] = 65
        send(0, bad, .invalidPdu)
        let batch = [CBATTRequest(write, peers[0], a[0]), CBATTRequest(write, peers[0], a[1])]
        let before = radio.replies.count
        relay.peripheralManager(radio, didReceiveWrite: batch)
        precondition(radio.replies.count == before + 1 && radio.replies.last == .requestNotSupported)
        precondition(radio.sent.isEmpty && status.1 == 0)

        // Interleave different connections, restart A, fill the radio after frame 1.
        radio.available = 2
        send(0, a[0])
        for i in 0..<4 { send(0, a[i]); send(1, b[i]) }
        precondition(status.1 == 0 && radio.sent.count == 2)
        radio.available = 10
        relay.peripheralManagerIsReady(toUpdateSubscribers: radio)
        precondition(status.1 == 2 && radio.sent.map { $0.1 } == a + b)
        precondition(radio.sent.allSatisfy { $0.0 === peers[2] })

        // Disconnect A while an answer is blocked. No suffix can leak to its replacement.
        radio.available = 0
        for frame in a { send(2, frame) }
        send(0, a[0])
        notify.subscribedCentrals?.removeFirst()
        relay.peripheralManager(radio, central: peers[0], didUnsubscribeFrom: notify)
        precondition(status.0 == 6)
        send(3, Data([0xF0, 0]))
        send(3, a[1], .invalidPdu)
        for frame in b { send(2, frame) }
        radio.available = 8
        relay.peripheralManagerIsReady(toUpdateSubscribers: radio)
        precondition(status.1 == 3 && radio.sent.count == 12)
        precondition(radio.sent.suffix(4).allSatisfy { $0.0 === peers[1] })

        // A missing destination drops the packet. Occupying the port later cannot replay it.
        notify.subscribedCentrals = [peers[1], peers[2]]
        for frame in a { send(2, frame) }
        precondition(status.0 == 6 && radio.sent.count == 12)
        notify.subscribedCentrals = peers
        register(0)
        radio.available = 0
        for _ in 0..<12 { for frame in a { send(2, frame) } }
        for frame in a.prefix(3) { send(2, frame) }
        send(2, a[3], .insufficientResources)
        relay.stop()
        precondition(!radio.isAdvertising && radio.services.isEmpty && radio.delegate == nil)
        precondition(status == (0, 0, "disabled"))

        // Simulate restoration with subscriptions in a different order and an active advertisement.
        relay.start()
        let restored = CBPeripheralManager.current!
        precondition(restored.restoreID == radio.restoreID && restored !== radio)
        restored.services = [service]
        restored.isAdvertising = true
        notify.subscribedCentrals = Array(peers.reversed())
        relay.peripheralManager(restored, willRestoreState: [CBPeripheralManagerRestoredStateServicesKey: [service]])
        restored.state = .poweredOn
        relay.peripheralManagerDidUpdateState(restored)
        relay.peripheralManagerIsReady(toUpdateSubscribers: radio)
        precondition(status == (0, 0, "listen") && restored.advertising.isEmpty)
        precondition(restored.services.count == 1 && restored.services[0] === service)
        send(2, a[0], .writeNotPermitted)
        register(2)
        register(0)
        for frame in a { send(2, frame) }
        precondition(restored.sent.count == 4 && restored.sent.allSatisfy { $0.0 === peers[0] })
        precondition(status == (5, 1, "ready"))
        // An IP station can be available even without a BLE desk.
        relay.peripheralManager(restored, central: peers[2], didUnsubscribeFrom: notify)
        var submitted: [(Int, String)] = []
        relay.onAlert = { submitted.append(($0, $1)) }
        for frame in a { send(0, frame) }
        precondition(submitted.count == 1 && submitted[0].0 == 0)
        precondition(submitted[0].1 == String(repeating: "A", count: 62) + "==")
        relay.reply(slot: 1, packet: submitted[0].1)
        relay.reply(slot: 0, packet: "invalid")
        precondition(restored.sent.count == 4)
        relay.reply(slot: 0, packet: submitted[0].1)
        precondition(restored.sent.count == 8)
        precondition(restored.sent.suffix(4).allSatisfy { $0.0 === peers[0] })
        precondition(restored.sent.suffix(4).map { $0.1 } == a)
        restored.state = .poweredOff
        relay.peripheralManagerDidUpdateState(restored)
        precondition(status == (0, 0, "disabled"))
        restored.state = .poweredOn
        relay.peripheralManagerDidUpdateState(restored)
        precondition(restored.services.count == 1 && restored.services[0] !== service)
        relay.peripheralManager(restored, didAdd: restored.services[0], error: nil)
        precondition(restored.advertising.count == 1)
        relay.peripheralManagerDidStartAdvertising(restored, error: NSError(domain: "sim", code: 1))
        precondition(status == (0, 0, "retry"))
        relay.stop()
        print("OK · protocol BLE, ports, ATT, queue, disconnect, stop, simulated restoration")
    }
}
