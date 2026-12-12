import CoreBluetooth
import Foundation

@main
enum RadioChecks {
    static func main() {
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
    }
}
