import Foundation

/// One subscribed BLE connection. Destroy the channel on every disconnect.
struct Channel {
    let port: Int
    private(set) var ready = false
    private var writes: [Data]
    private var incoming: [UInt8] = []
    private var incomingSlot: Int?

    init?(port: Int) {
        guard (0...2).contains(port) else { return nil }
        self.port = port
        writes = [Data([0xF0, UInt8(port)])]
    }

    var pendingWrite: Data? { writes.first }

    /// Advance only on a successful GATT write response, never on a timer.
    mutating func acknowledgeWrite() {
        guard !writes.isEmpty else { return }
        writes.removeFirst()
        ready = true
    }

    private func accepts(_ slot: Int) -> Bool {
        (0...1).contains(slot) && (port == 2 || port == slot)
    }

    private static let alphabet = Set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".utf8)

    private static func valid(_ bytes: [UInt8]) -> Bool {
        bytes.count == 64 && bytes.suffix(2).elementsEqual("==".utf8)
            && bytes.prefix(62).allSatisfy(alphabet.contains)
    }

    /// Bound the backlog to three complete packets. The web endpoint retries losses.
    mutating func enqueue(port: Int, slot: Int, packet: String) {
        guard ready, port == self.port, accepts(slot), writes.count <= 8,
              packet.utf8.count == 64 else { return }
        let bytes = Array(packet.utf8)
        guard Self.valid(bytes) else { return }
        for index in 0..<4 {
            let start = 16 * index
            var fragment = Data([UInt8(slot), UInt8(index)])
            fragment.append(contentsOf: bytes[start..<(start + 16)])
            writes.append(fragment)
        }
    }

    mutating func receive(_ fragment: Data) -> (slot: Int, packet: String)? {
        guard ready, fragment.count == 18 else {
            resetInput()
            return nil
        }
        let bytes = Array(fragment)
        let slot = Int(bytes[0])
        let index = Int(bytes[1])
        if index == 0 {
            resetInput()
            incomingSlot = slot
        }
        guard accepts(slot), incomingSlot == slot, index == incoming.count / 16 else {
            resetInput()
            return nil
        }
        incoming.append(contentsOf: bytes.dropFirst(2))
        guard index == 3 else { return nil }
        defer { resetInput() }
        guard Self.valid(incoming) else { return nil }
        return (slot, String(decoding: incoming, as: UTF8.self))
    }

    private mutating func resetInput() {
        incoming.removeAll(keepingCapacity: true)
        incomingSlot = nil
    }
}
