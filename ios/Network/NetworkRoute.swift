import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

@MainActor
final class NetworkRoute {
    private let base: URL?
    private let onReply: (Int, String) -> Void
    private let onStatus: (String) -> Void
    private var session: URLSession?
    private var pending: [Int: URLSessionDataTask] = [:]

    static func valid(_ endpoint: String) -> Bool {
        origin(endpoint) != nil
    }

    private static func origin(_ endpoint: String) -> URL? {
        guard endpoint.utf8.count <= 280,
              endpoint.utf8.allSatisfy({ (33...126).contains($0) }),
              let parts = URLComponents(string: endpoint),
              let scheme = parts.scheme?.lowercased(), scheme == "http" || scheme == "https",
              let name = parts.host, !name.isEmpty else { return nil }
        if let port = parts.port, !(1...65535).contains(port) { return nil }

        // Match the supplied authority verbatim, before accepting any URL normalization.
        let host = name == "::1" ? "[::1]" : name
        let port = parts.port.map { ":\($0)" } ?? ""
        let origin = "\(scheme)://\(host)\(port)"
        guard endpoint.lowercased() == origin.lowercased() ||
              endpoint.lowercased() == origin.lowercased() + "/" else { return nil }

        let labels = host.split(separator: ".", omittingEmptySubsequences: false)
        if host == "[::1]" {
            return URL(string: origin)
        } else if scheme == "http" || host.allSatisfy({ $0.isNumber || $0 == "." }) {
            let ip = labels.compactMap { UInt8($0) }
            guard labels.count == 4, ip.count == 4,
                  ip.map({ String($0) }).joined(separator: ".") == host else { return nil }
            if scheme == "http" {
                guard ip[0] == 127 || ip[0] == 10 ||
                      (ip[0] == 172 && (16...31).contains(ip[1])) ||
                      (ip[0] == 192 && ip[1] == 168) else { return nil }
            }
        } else {
            guard host.count <= 253, labels.allSatisfy({ label in
                (1...63).contains(label.count) && label.first != "-" && label.last != "-" &&
                label.allSatisfy { $0.isLetter || $0.isNumber || $0 == "-" }
            }) else { return nil }
        }
        return URL(string: origin)
    }

    init(endpoint: String, onReply: @escaping (Int, String) -> Void,
         onStatus: @escaping (String) -> Void) {
        base = Self.origin(endpoint)
        self.onReply = onReply
        self.onStatus = onStatus
        guard base != nil else { return }

        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.urlCache = nil
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        config.timeoutIntervalForRequest = 3
        config.timeoutIntervalForResource = 4
        let reader = ReplyReader { [weak self] id, code, body in
            self?.finish(id: id, code: code, body: body)
        }
        session = URLSession(configuration: config, delegate: reader, delegateQueue: nil)
    }

    private static func validPacket(_ packet: String) -> Bool {
        packet.utf8.count == 64 && packet.hasSuffix("==") &&
        packet.utf8.prefix(62).allSatisfy { byte in
            switch byte {
            case 65...90, 97...122, 48...57, 43, 47: return true
            default: return false
            }
        }
    }

    func send(slot: Int, packet: String) {
        guard let session, let base, slot == 0 || slot == 1,
              pending[slot] == nil, Self.validPacket(packet) else { return }
        var request = URLRequest(url: base.appendingPathComponent("v1/alert/\(slot)"))
        request.httpMethod = "POST"
        request.setValue("text/plain", forHTTPHeaderField: "Content-Type")
        request.httpBody = Data(packet.utf8)
        let task = session.dataTask(with: request)
        pending[slot] = task
        task.resume()
    }

    private func finish(id: Int, code: Int?, body: Data?) {
        guard let slot = pending.first(where: { $0.value.taskIdentifier == id })?.key else { return }
        pending[slot] = nil
        if code == 202, let body, body.isEmpty {
            onStatus("ready")
        } else if code == 200, let body, let packet = String(data: body, encoding: .ascii),
                  Self.validPacket(packet) {
            onStatus("ready")
            if session != nil { onReply(slot, packet) }
        } else {
            onStatus("retry")
        }
    }

    func close() {
        pending.removeAll()
        session?.invalidateAndCancel()
        session = nil
    }

    deinit {
        session?.invalidateAndCancel()
    }
}

// URLSession serializes its delegate calls on its own queue. Only that queue touches bodies.
private final class ReplyReader: NSObject, URLSessionDataDelegate, @unchecked Sendable {
    private let complete: @MainActor @Sendable (Int, Int?, Data?) -> Void
    private var bodies: [Int: Data] = [:]

    init(complete: @escaping @MainActor @Sendable (Int, Int?, Data?) -> Void) {
        self.complete = complete
    }

    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask,
                    didReceive response: URLResponse,
                    completionHandler: @escaping @Sendable (URLSession.ResponseDisposition) -> Void) {
        guard let http = response as? HTTPURLResponse, http.expectedContentLength <= 64 else {
            completionHandler(.cancel)
            return
        }
        let header = http.value(forHTTPHeaderField: "Content-Type") ?? ""
        let type = header.components(separatedBy: ";").first?.trimmingCharacters(in: .whitespaces).lowercased()
        guard http.statusCode == 202 || (http.statusCode == 200 && type == "text/plain") else {
            completionHandler(.cancel)
            return
        }
        bodies[dataTask.taskIdentifier] = Data()
        completionHandler(.allow)
    }

    func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
        let id = dataTask.taskIdentifier
        guard let size = bodies[id]?.count, data.count <= 64 - size else {
            bodies[id] = nil
            dataTask.cancel()
            return
        }
        bodies[id]?.append(data)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        let id = task.taskIdentifier
        let code = (task.response as? HTTPURLResponse)?.statusCode
        let body = bodies.removeValue(forKey: id)
        let result = error == nil ? body : nil
        Task { @MainActor [complete] in complete(id, code, result) }
    }
}
