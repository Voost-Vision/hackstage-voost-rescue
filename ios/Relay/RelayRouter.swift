import Foundation

/// One BLE session. The only identifiers here are in-memory subscription handles.
struct RelayRouter {
    enum Result {
        case accepted, invalidLength, invalidFrame, denied, full
    }

    private struct Packet {
        let source: UUID
        let destination: UUID
        var frames: [Data]
    }

    private static let desk: UInt8 = 2
    private static let maxPackets = 12
    private var ports: [UInt8: UUID] = [:]
    private var partial: [UUID: [Data]] = [:]
    private var pending: [Packet] = []
    private(set) var forwarded = 0

    var mask: Int { ports.keys.reduce(0) { $0 | (1 << $1) } }

    mutating func retainSubscribers(_ live: Set<UUID>) {
        for peer in ports.values.filter({ !live.contains($0) }) { disconnect(peer) }
    }

    mutating func disconnect(_ peer: UUID) {
        guard let port = ports.first(where: { $0.value == peer })?.key else { return }
        ports[port] = nil
        partial[peer] = nil
        // A new occupant of this port must never get the tail of an old message.
        partial = partial.filter { _, frames in
            port != Self.desk && frames[0].first != port
        }
        pending.removeAll { $0.source == peer || $0.destination == peer }
    }

    mutating func cancelAssembly(from peer: UUID) {
        partial[peer] = nil
    }

    /// Called only for a subscribed central, once per write with response.
    mutating func write(_ data: Data, from peer: UUID,
                        submit: ((Int, String) -> Void)? = nil) -> Result {
        // Every discontinuity, including an invalid write, forgets the prefix.
        var frames = partial.removeValue(forKey: peer) ?? []
        let port = ports.first(where: { $0.value == peer })?.key
        guard data.count == 2 || data.count == 18 else { return .invalidLength }
        let bytes = Array(data)
        if bytes.count == 2 {
            let requested = bytes[1]
            guard bytes[0] == 0xF0, requested <= Self.desk else { return .invalidFrame }
            guard port == nil || port == requested,
                  ports[requested] == nil || ports[requested] == peer else { return .denied }
            ports[requested] = peer
            return .accepted
        }

        guard let port else { return .denied }
        let slot = bytes[0]
        let index = Int(bytes[1])
        guard slot < Self.desk, index < 4 else { return .invalidFrame }
        guard port == Self.desk || port == slot else { return .denied }
        if index == 0 { frames.removeAll() }
        guard frames.count == index, index == 0 || frames[0].first == slot else {
            return .invalidFrame
        }
        // Validate the wire alphabet and padding, without decoding the payload.
        for (i, byte) in bytes.dropFirst(2).enumerated() {
            if index == 3 && i >= 14 {
                guard byte == 61 else { return .invalidFrame } // =
            } else {
                switch byte {
                case 65...90, 97...122, 48...57, 43, 47: break // A-Z a-z 0-9 + /
                default: return .invalidFrame
                }
            }
        }
        frames.append(data)
        if frames.count < 4 {
            partial[peer] = frames
        } else {
            if port != Self.desk, let submit {
                submit(Int(slot), String(decoding: frames.flatMap { $0.dropFirst(2) }, as: UTF8.self))
            }
            if let destination = ports[port == Self.desk ? slot : Self.desk] {
                guard pending.count < Self.maxPackets else { return .full }
                pending.append(Packet(source: peer, destination: destination, frames: frames))
            }
        }
        // A successful ATT write says nothing about delivery to the destination.
        return .accepted
    }

    mutating func enqueueReply(slot: Int, packet: String) -> Bool {
        guard (0...1).contains(slot), let target = ports[UInt8(slot)],
              pending.count < Self.maxPackets, var channel = Channel(port: 2) else { return false }
        channel.acknowledgeWrite()
        channel.enqueue(port: 2, slot: slot, packet: packet)
        var frames: [Data] = []
        while let fragment = channel.pendingWrite {
            frames.append(fragment)
            channel.acknowledgeWrite()
        }
        guard frames.count == 4 else { return false }
        pending.append(Packet(source: target, destination: target, frames: frames))
        return true
    }

    /// False leaves the first rejected fragment at the head for the BLE ready callback.
    mutating func drain(_ send: (UUID, Data) -> Bool) -> Bool {
        while let packet = pending.first {
            guard send(packet.destination, packet.frames[0]) else { return false }
            pending[0].frames.removeFirst()
            if pending[0].frames.isEmpty {
                pending.removeFirst()
                forwarded += 1
            }
        }
        return true
    }
}
