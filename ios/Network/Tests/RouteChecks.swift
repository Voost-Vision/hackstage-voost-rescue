import Foundation

@main
@MainActor
struct RouteChecks {
    static func checkOrigins() {
        for endpoint in [
            "http://127.0.0.1:8787", "http://[::1]:8787", "http://10.0.0.1/",
            "http://172.16.0.1", "http://172.31.255.254:65535", "http://192.168.10.8:1",
            "https://desk.example:443", "https://192.168.10.8/", "https://localhost"
        ] {
            precondition(NetworkRoute.valid(endpoint), endpoint)
        }
        for endpoint in [
            "", "127.0.0.1", "ftp://10.0.0.1", "http://localhost", "http://desk.example",
            "http://172.15.255.255", "http://172.32.0.1", "http://192.169.0.1", "http://0.0.0.0",
            "http://169.254.1.1", "http://100.64.1.1", "http://[::ffff:127.0.0.1]",
            "http://127.1", "http://0177.0.0.1", "http://0x7f.0.0.1", "http://2130706433",
            "http://10.0.0.256", "http://10.+0.0.1", "http://10.0.0.01", "http://10.0.0.1.",
            "http://%31%30.0.0.1", "http://10.0.0.1.example", "http://10.0.0.1@desk.example",
            "http://desk.example@127.0.0.1", "http://10.0.0.1:0", "http://10.0.0.1:65536",
            "http://127.0.0.1:", "http://127.0.0.1//", "http://10.0.0.1\n",
            "https://user@desk.example", "https://desk.example/path",
            "https://desk.example?", "https://desk.example/#", " https://desk.example"
        ] {
            precondition(!NetworkRoute.valid(endpoint), endpoint)
        }
    }

    static func main() async throws {
        checkOrigins()
        guard let endpoint = readLine(), endpoint.hasPrefix("http://127.0.0.1:"),
              NetworkRoute.valid(endpoint), let a = readLine(), let b = readLine() else {
            fatalError("Se acceptă doar adresa locală de probă și două pachete fictive.")
        }
        var states: [String] = []
        var replies: [Int: String] = [:]
        let route = NetworkRoute(endpoint: endpoint, onReply: { slot, packet in
            precondition(replies[slot] == nil)
            replies[slot] = packet
        }, onStatus: { states.append($0) })

        @MainActor func waitFor(_ count: Int) async throws {
            for _ in 0..<600 {
                if states.count == count { return }
                try await Task.sleep(nanoseconds: 10_000_000)
            }
            fatalError("Lipsește rezultatul unei încercări.")
        }

        route.send(slot: -1, packet: a)
        route.send(slot: 2, packet: b)
        route.send(slot: 0, packet: a + "\n")
        route.send(slot: 1, packet: String(b.dropLast(2)) + "--")
        route.send(slot: 0, packet: a)
        route.send(slot: 0, packet: a)
        route.send(slot: 1, packet: b)
        route.send(slot: 1, packet: b)
        try await waitFor(2)
        precondition(states == ["ready", "ready"])

        if CommandLine.arguments.last == "faults" {
            precondition(replies.isEmpty)
            // Same session and slot after each bad response, including the timeout.
            for index in 1...9 {
                route.send(slot: 0, packet: a)
                try await waitFor(2 + index)
                precondition(states.last == "retry" && replies.isEmpty)
            }
            route.send(slot: 0, packet: a)
            try await waitFor(12)
            precondition(states.last == "ready" && replies[0] == a)
            route.send(slot: 1, packet: b)
            try await Task.sleep(nanoseconds: 150_000_000)
            route.close()
            route.close()
            route.send(slot: 0, packet: a)
            try await Task.sleep(nanoseconds: 550_000_000)
            precondition(states.count == 12 && replies[1] == nil)
        } else {
            route.close()
            // The test runner reads this private pipe and verifies both replies with Mesh.Phone.
            let packets = [replies[0], replies[1]]
            FileHandle.standardOutput.write(try JSONEncoder().encode(packets))
        }
    }
}
