import CoreBluetooth
import Foundation

@main
enum RadioChecks {
    static func main() {
        let args = CommandLine.arguments
        if args.count == 4 {
            transfer(port: Int(args[1])!, slot: Int(args[2])!, packet: args[3])
            return
        }
        let radio = RelayCentral()
        var mask = 0
        var state = ""
        var delivered: [String] = []
        radio.onLink = { mask = $0; state = $1 }
        radio.onFrame = { port, slot, packet in
            precondition(port == 2 && slot == 1)
            delivered.append(packet)
        }

        radio.configure(3)
        precondition(CBCentralManager.latest == nil)
        radio.configure(2)
        let central = CBCentralManager.latest!
        central.state = .unauthorized
        radio.centralManagerDidUpdateState(central)
        precondition(state == "permission" && radio.permissionDenied)
        central.state = .poweredOff
        radio.centralManagerDidUpdateState(central)
        precondition(state == "disabled" && central.scan == nil)
        central.state = .poweredOn
        radio.centralManagerDidUpdateState(central)
        precondition(central.scan == [CBUUID(string: "63c31e00-0b15-4f20-99e9-2b473c4e6300")])

        let relay = CBPeripheral()
        radio.centralManager(central, didDiscover: relay, advertisementData: [:], rssi: -60)
        precondition(central.target === relay && central.scan == nil)
        radio.centralManager(central, didConnect: relay)
        radio.peripheral(relay, didDiscoverServices: nil)
        let service = relay.services!.first!
        radio.peripheral(relay, didDiscoverCharacteristicsFor: service, error: nil)
        let tx = service.characteristics!.first!
        let rx = relay.subscription!
        precondition(tx.uuid == CBUUID(string: "63c31e01-0b15-4f20-99e9-2b473c4e6300"))
        precondition(rx.uuid == CBUUID(string: "63c31e02-0b15-4f20-99e9-2b473c4e6300"))
        precondition(relay.writes.isEmpty)
        rx.isNotifying = true
        radio.peripheral(relay, didUpdateNotificationStateFor: rx, error: nil)
        precondition(relay.writes == [Data([0xF0, 2])] && mask == 0)
        radio.peripheral(relay, didWriteValueFor: tx, error: nil)
        precondition(mask == 4 && state == "ready")

        let packet = String(repeating: "A", count: 62) + "=="
        radio.send(port: 2, slot: 1, packet: packet)
        radio.send(port: 2, slot: 0, packet: packet)
        for i in 1...4 {
            precondition(relay.writes.count == i + 1)
            rx.value = relay.writes[i]
            radio.peripheral(relay, didUpdateValueFor: rx, error: nil)
            radio.peripheral(relay, didWriteValueFor: tx, error: nil)
        }
        precondition(delivered == [packet] && relay.writes[5].prefix(2) == Data([0, 0]))
        radio.peripheral(relay, didWriteValueFor: tx, error: NSError(domain: "test", code: 1))
        precondition(state == "retry" && mask == 0 && central.target == nil)
        radio.configure(1)
        let next = CBCentralManager.latest!
        precondition(next !== central && state == "dial")
        radio.centralManager(central, didDisconnectPeripheral: relay, error: nil)
        radio.peripheral(relay, didWriteValueFor: tx, error: nil)
        precondition(relay.writes.count == 6 && state == "dial" && next.delegate != nil)
        radio.configure(-1)
        precondition(next.delegate == nil)
        print("OK · radio simulat, permisiuni, abonare, scrieri succesive, eroare și schimbare de rol")
        checkRelayChoice()
    }
}

private let alert = String(repeating: "A", count: 62) + "=="
private let reply = String(repeating: "B", count: 62) + "=="
private let other = String(repeating: "C", count: 62) + "=="

/// One endpoint with an explicit clock, delegate events and a simulated page.
private final class Terminal {
    let clock = RadioClock()
    let port: Int
    let radio: RelayCentral
    let central: CBCentralManager
    let first = CBPeripheral()
    var mask = 0
    var received: [String] = []
    var onReady: (() -> Void)?

    init(_ port: Int) {
        self.port = port
        let time = clock
        radio = RelayCentral(now: { time.time }, schedule: time.schedule)
        radio.configure(port)
        central = CBCentralManager.latest!
        radio.onLink = { [weak self] mask, status in
            self?.mask = mask
            if status == "ready" { self?.onReady?() }
        }
        radio.onFrame = { [weak self] p, slot, packet in
            precondition(p == port && (p == 2 || p == slot))
            self?.received.append(packet)
        }
        central.state = .poweredOn
        radio.centralManagerDidUpdateState(central)
        offer(first)
        register(first)
    }

    func offer(_ peer: CBPeripheral) {
        radio.centralManager(central, didDiscover: peer, advertisementData: [:], rssi: -60)
    }

    func register(_ peer: CBPeripheral) {
        precondition(mask == 0 && central.target === peer && central.scan == nil)
        radio.centralManager(central, didConnect: peer)
        radio.peripheral(peer, didDiscoverServices: nil)
        let service = peer.services!.first!
        radio.peripheral(peer, didDiscoverCharacteristicsFor: service, error: nil)
        let rx = peer.subscription!
        rx.isNotifying = true
        radio.peripheral(peer, didUpdateNotificationStateFor: rx, error: nil)
        precondition(peer.writes.last == Data([0xF0, UInt8(port)]))
        radio.peripheral(peer, didWriteValueFor: service.characteristics!.first!, error: nil)
        precondition(mask == 1 << port)
    }

    @discardableResult
    func send(_ packet: String = alert, slot: Int? = nil, after seconds: TimeInterval = 1.5) -> [Data] {
        clock.advance(seconds)
        let relay = central.target!
        let before = relay.writes.count
        radio.send(port: port, slot: slot ?? port, packet: packet)
        if central.target !== relay {
            precondition(mask == 0 && relay.delegate == nil && relay.writes.count == before)
            return []
        }
        let tx = relay.services!.first!.characteristics!.first!
        for i in 1...4 {
            precondition(relay.writes.count == before + i)
            radio.peripheral(relay, didWriteValueFor: tx, error: nil)
        }
        return Array(relay.writes.suffix(4))
    }

    func notify(_ fragments: [Data], from source: CBPeripheral? = nil) {
        let relay = source ?? central.target!
        let rx = relay.subscription!
        for data in fragments {
            rx.value = data
            radio.peripheral(relay, didUpdateValueFor: rx, error: nil)
        }
    }

    func startSearch(_ packet: String = alert) {
        send(packet, after: 0)
        for _ in 1...3 { send(packet) }
        precondition(central.scan == nil)
        send(packet)
        precondition(central.scan == [CBUUID(string: "63c31e00-0b15-4f20-99e9-2b473c4e6300")])
    }
}

private func checkRelayChoice() {
    let desk = Terminal(2)
    let snapshot = desk.send(reply, slot: 1)
    let late = desk.send(other, slot: 1)
    for _ in 1...20 { desk.send(reply, slot: 0) }
    precondition(desk.central.scans == 1)

    let phone = Terminal(1)
    let second = CBPeripheral()
    phone.startSearch()
    precondition(phone.received.isEmpty && phone.first.writes.count == 21)
    phone.offer(second)
    // Neither receipt of a syntactically valid frame nor verification on a
    // different port / another transport proves the current BLE route works.
    phone.notify(snapshot)
    phone.radio.confirmed(port: 0, packet: reply)
    phone.radio.confirmed(port: 1, packet: other)
    precondition(phone.send().isEmpty && phone.central.target === second)
    phone.radio.centralManager(phone.central, didDisconnectPeripheral: phone.first, error: nil)
    phone.notify(late, from: phone.first)
    precondition(phone.received == [reply])
    // Simulate the immediate retry triggered by meshLink on a new ready mask.
    phone.onReady = { [weak phone] in phone?.send(after: 0) }
    phone.register(second)
    phone.onReady = nil
    precondition(second.writes == Array(phone.first.writes.prefix(5)))
    phone.radio.confirmed(port: 1, packet: reply) // delayed validation of the old link
    for _ in 1...4 { phone.send() }
    precondition(phone.central.scan != nil)
    phone.offer(phone.first)
    phone.notify(late)
    phone.radio.confirmed(port: 1, packet: other)
    precondition(phone.central.scan == nil && phone.received == [reply, other])
    for _ in 1...4 {
        for _ in 1...6 { phone.send() }
        phone.notify(snapshot)
        phone.radio.confirmed(port: 1, packet: reply)
    }
    precondition(phone.central.target === second && phone.central.scans == 3)
    precondition(phone.central.cancellations == 1 && second.writes.count == 117)
    // If that path later stops answering, give a new peer priority over the first.
    for _ in 1...8 { phone.send() }
    phone.offer(phone.first)
    precondition(phone.send().isEmpty)
    phone.register(phone.first)
    phone.startSearch()
    phone.offer(second)
    let third = CBPeripheral()
    phone.offer(third)
    precondition(phone.send().isEmpty && phone.central.target === third)
    phone.radio.configure(-1)
    phone.clock.advance(60)
    precondition(phone.central.delegate == nil && phone.central.target == nil)
    print("OK · releu fără răspuns, retransmitere, validare întârziată, rută bună și a treia cale")

    let alone = Terminal(0)
    for _ in 1...12 {
        alone.clock.advance(1.5)
        alone.radio.send(port: 0, slot: 1, packet: alert)
        alone.radio.send(port: 1, slot: 1, packet: alert)
        alone.radio.send(port: 0, slot: 0, packet: "invalid")
    }
    precondition(alone.central.scans == 1 && alone.first.writes.count == 1)
    alone.startSearch()
    alone.offer(CBPeripheral(identifier: alone.first.identifier))
    for _ in 1...8 { alone.send() }
    precondition(alone.central.connections == 1 && alone.central.scans == 3)
    alone.offer(CBPeripheral())
    alone.clock.advance(60) // no further alert, no timer-driven change or scan
    precondition(alone.central.scan == nil && alone.central.cancellations == 0)
    precondition(alone.central.scans == 3 && alone.first.writes.count == 53)
    alone.startSearch()
    alone.offer(CBPeripheral())
    alone.send(other)
    precondition(alone.central.scan == nil && alone.central.target === alone.first)
    for _ in 1...4 { alone.send(other) }
    precondition(alone.central.scan != nil)
    alone.radio.configure(-1)
    alone.clock.advance(30)
    precondition(alone.central.scan == nil && alone.central.target == nil)
    print("OK · releu unic, porturi greșite, repaus, schimbarea alertei, oprire, dispecerat stabil")

    // Each new request arrives before the previous packet's fourth write
    // response. The queue stays busy for the entire search.
    let slow = Terminal(0)
    let tx = slow.first.services!.first!.characteristics!.first!
    slow.radio.send(port: 0, slot: 0, packet: alert)
    for round in 1...5 {
        slow.clock.advance(1.5)
        slow.radio.send(port: 0, slot: 0, packet: alert)
        for index in 0...3 {
            precondition(slow.central.target === slow.first)
            precondition(slow.first.writes.last?[1] == UInt8(index))
            slow.radio.peripheral(slow.first, didWriteValueFor: tx, error: nil)
        }
        if round == 4 {
            precondition(slow.central.scan != nil)
            slow.offer(second)
        }
    }
    precondition(slow.first.writes.count == 21 && slow.central.target === second)
    slow.register(second)
    slow.send()
    slow.radio.configure(-1)
    print("OK · coadă ocupată continuu, schimbare numai după al patrulea fragment")
}

/// The existing exercise.cjs can also use this binary as its transport.
/// Each call creates a fresh link. Only the second relay reaches the desk.
private func transfer(port: Int, slot: Int, packet: String) {
    let phone = Terminal(slot)
    let desk = Terminal(2)
    let outbound = port == 2 ? alert : packet
    phone.startSearch(outbound)
    let reachable = CBPeripheral()
    phone.offer(reachable)
    precondition(phone.send(outbound).isEmpty)
    phone.register(reachable)
    if port == 2 {
        phone.notify(desk.send(packet, slot: slot))
        precondition(phone.received == [packet])
        print(phone.received[0])
    } else {
        precondition(port == slot)
        desk.notify(phone.send(packet))
        precondition(desk.received == [packet])
        print(desk.received[0])
    }
}
