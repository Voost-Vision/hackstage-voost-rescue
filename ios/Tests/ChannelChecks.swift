import Foundation

private let packet = String(repeating: "A", count: 60) + "+/=="
private let other = String(repeating: "9", count: 62) + "=="

private func registered(_ port: Int) -> Channel {
    var channel = Channel(port: port)!
    precondition(!channel.ready && channel.pendingWrite == Data([0xF0, UInt8(port)]))
    channel.enqueue(port: port, slot: 0, packet: packet)
    channel.acknowledgeWrite()
    precondition(channel.ready && channel.pendingWrite == nil)
    return channel
}

private func drain(_ channel: inout Channel) -> [Data] {
    var fragments: [Data] = []
    while let next = channel.pendingWrite {
        fragments.append(next)
        channel.acknowledgeWrite()
    }
    return fragments
}

/// A test relay only forwards the four untouched writes to the opposite endpoint.
private func transfer(port: Int, slot: Int, value: String) {
    var source = registered(port)
    var destination = registered(port == 2 ? slot : 2)
    source.enqueue(port: port, slot: slot, packet: value)
    let fragments = drain(&source)
    precondition(fragments.count == 4)
    for (i, fragment) in fragments.enumerated() {
        let frame = destination.receive(fragment)
        if i < 3 {
            precondition(frame == nil)
        } else {
            precondition(frame?.slot == slot && frame?.packet == value)
            print(frame!.packet)
        }
    }
}

@main
enum ChannelChecks {
    static func main() {
        let args = CommandLine.arguments
        if args.count == 4 {
            transfer(port: Int(args[1])!, slot: Int(args[2])!, value: args[3])
            return
        }

        for role in [-1, 3, 4] { precondition(Channel(port: role) == nil) }
        var a = registered(0)
        var b = registered(1)
        var desk = registered(2)
        a.enqueue(port: 1, slot: 0, packet: packet)
        a.enqueue(port: 0, slot: 1, packet: packet)
        desk.enqueue(port: 2, slot: 2, packet: packet)
        for text in [packet + "x", String(packet.dropLast()), other + "\n",
                     "!" + packet.dropFirst(), "ș" + packet.dropFirst(2), other.dropLast() + "A"] {
            a.enqueue(port: 0, slot: 0, packet: String(text))
        }
        precondition(a.pendingWrite == nil && desk.pendingWrite == nil)

        desk.enqueue(port: 2, slot: 0, packet: packet)
        desk.enqueue(port: 2, slot: 1, packet: other)
        let fragments = drain(&desk)
        precondition(fragments.count == 8)
        for (i, fragment) in fragments.enumerated() {
            precondition(fragment.count == 18)
            precondition(fragment.prefix(2) == Data([UInt8(i / 4), UInt8(i % 4)]))
            let forA = a.receive(fragment)
            let forB = b.receive(fragment)
            precondition(forA?.packet == (i == 3 ? packet : nil))
            precondition(forB?.packet == (i == 7 ? other : nil))
        }

        // Every discontinuity invalidates the partial packet, even if followed by its missing part.
        let f = fragments
        for invalid in [f[2], f[5], f[1].dropLast(), Data(), Data(repeating: 255, count: 18)] {
            for part in [f[0], invalid, f[1], f[2], f[3]] {
                precondition(desk.receive(part) == nil)
            }
        }
        var corrupt = f[3]
        corrupt[17] = 65
        for part in [f[0], f[1], f[2], corrupt] { precondition(desk.receive(part) == nil) }
        precondition(desk.receive(f[0]) == nil)
        desk = registered(2)
        for part in [f[1], f[2], f[3]] { precondition(desk.receive(part) == nil) }
        for part in [f[0], f[1], f[4], f[5], f[6]] { precondition(desk.receive(part) == nil) }
        let restarted = desk.receive(f[7])
        precondition(restarted?.slot == 1 && restarted?.packet == other)

        for _ in 0..<10 { a.enqueue(port: 0, slot: 0, packet: packet) }
        precondition(drain(&a).count == 12)
        print("OK · porturi, înregistrare, coadă, fragmente, pierderi, deconectare")
    }
}
