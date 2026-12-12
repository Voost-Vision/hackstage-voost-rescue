import SwiftUI
import UIKit
import WebKit

// Own the peripheral independently of the view. iOS can relaunch for restoration
// before creating a window, or suspend us between any two Bluetooth events.
@MainActor
private final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        RelayHub.shared.restore()
        return true
    }
}

@MainActor
private final class RelayHub {
    static let shared = RelayHub()
    private let settings = UserDefaults.standard
    private var network: NetworkRoute?
    private var origin = ""
    var onState: ((Bool, Int, Int, String) -> Void)?
    var onRoute: ((String) -> Void)?
    private var last = (0, 0, "disabled")
    private(set) var enabled = false
    var denied: Bool { last.2 == "permission" }

    private lazy var service: RelayService = {
        let relay = RelayService { [weak self] mask, count, state in
            self?.last = (mask, count, state)
            self?.report()
        }
        relay.onAlert = { [weak self] slot, packet in self?.network?.send(slot: slot, packet: packet) }
        return relay
    }()

    func report() {
        onState?(enabled, last.0, last.1, last.2)
    }

    func restore() {
        guard settings.bool(forKey: "voost.relay") else { return }
        setRelay(true, endpoint: settings.string(forKey: "voost.relay.origin") ?? "")
    }

    func setRelay(_ active: Bool, endpoint: String) {
        enabled = active
        settings.set(active, forKey: "voost.relay")
        setRoute(active ? endpoint : "")
        if active { service.start() }
        else {
            service.stop()
            last = (0, 0, "disabled")
            report()
        }
    }

    func setRoute(_ endpoint: String) {
        let value = enabled && NetworkRoute.valid(endpoint) ? endpoint : ""
        settings.set(value, forKey: "voost.relay.origin")
        guard value != origin else { return }
        origin = value
        network?.close()
        network = nil
        guard !origin.isEmpty else { return }
        network = NetworkRoute(endpoint: origin, onReply: { [weak self] slot, packet in
            self?.service.reply(slot: slot, packet: packet)
        }, onStatus: { [weak self] state in self?.onRoute?(state) })
    }
}

@main
struct VoostApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var failed = false

    private var page: URL? {
        guard let directory = Bundle.main.resourceURL?.appendingPathComponent("web", isDirectory: true),
              ["index.html", "style.css", "mesh.js", "orbit.js", "orbit.css", "range.js", "range.css", "trial-log.js", "sos-fix.js", "app.js"].allSatisfy({
                  FileManager.default.fileExists(atPath: directory.appendingPathComponent($0).path)
              }) else { return nil }
        return directory.appendingPathComponent("index.html")
    }

    var body: some Scene {
        WindowGroup {
            if let page, !failed {
                MeshView(page: page, failed: $failed)
            } else {
                VStack(spacing: 16) {
                    Text("Voost · Exercițiu").font(.title2.bold())
                    Text("Nu am putut deschide exercițiul pe acest telefon. Verifică instalarea aplicației.")
                    if page != nil {
                        Button("Reîncearcă") { failed = false }.buttonStyle(.borderedProminent)
                    }
                }
                .multilineTextAlignment(.center)
                .padding()
            }
        }
    }
}

@MainActor
private struct MeshView: UIViewRepresentable {
    let page: URL
    @Binding var failed: Bool
    @Environment(\.scenePhase) private var phase

    func makeCoordinator() -> Bridge {
        Bridge(page: page, failed: $failed)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        let scripts = config.userContentController
        scripts.add(context.coordinator, name: "voost")
        scripts.addUserScript(WKUserScript(source: Bridge.script, injectionTime: .atDocumentStart,
                                           forMainFrameOnly: true))
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        context.coordinator.view = view
        view.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        context.coordinator.setForeground(phase != .background)
    }

    static func dismantleUIView(_ uiView: WKWebView, coordinator: Bridge) {
        coordinator.setForeground(false)
        uiView.configuration.userContentController.removeScriptMessageHandler(forName: "voost")
    }
}

@MainActor
private final class Bridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    static let script = """
        window.Voost = Object.freeze({
            ios: true,
            setRelay(enabled) {
                window.webkit.messageHandlers.voost.postMessage({enabled});
            },
            setRoute(endpoint) {
                window.webkit.messageHandlers.voost.postMessage({endpoint});
            },
            configure(role) {
                window.webkit.messageHandlers.voost.postMessage({role});
            },
            setActive(slot, enabled, until) {
                window.webkit.messageHandlers.voost.postMessage({slot, active: enabled, until});
            },
            confirmed(slot, packet) {
                window.webkit.messageHandlers.voost.postMessage({slot, confirmed: packet});
            },
            send(port, slot, packet) {
                window.webkit.messageHandlers.voost.postMessage({port, slot, packet});
            }
        });
        """

    weak var view: WKWebView?
    private let page: URL
    private let failed: Binding<Bool>
    private let radio = RelayCentral()
    private let hub = RelayHub.shared
    private var origin = ""
    private var network: NetworkRoute?
    private var role = -1
    private var foreground = false
    private var activeUntil: TimeInterval = 0
    private var sending: Bool {
        foreground && (0...1).contains(role) && activeUntil > Date().timeIntervalSince1970
    }

    private func updateRadio() {
        radio.configure(foreground && (role == 2 || sending) ? role : -1)
    }

    init(page: URL, failed: Binding<Bool>) {
        self.page = page.resolvingSymlinksInPath()
        self.failed = failed
        super.init()
        hub.onState = { [weak self] enabled, mask, count, status in
            self?.view?.callAsyncJavaScript(
                "window.meshRelay?.(enabled, mask, count, status)",
                arguments: ["enabled": enabled, "mask": mask, "count": count, "status": status],
                in: nil, in: .page, completionHandler: nil
            )
        }
        hub.onRoute = { [weak self] state in self?.routeStatus(state) }
        radio.onLink = { [weak self] mask, status in
            self?.view?.callAsyncJavaScript(
                "window.meshLink?.(mask, 0, status)",
                arguments: ["mask": mask, "status": status], in: nil, in: .page, completionHandler: nil
            )
        }
        radio.onFrame = { [weak self] port, slot, packet in
            self?.view?.callAsyncJavaScript(
                "window.meshFrame?.(port, slot, packet, 'ble')",
                arguments: ["port": port, "slot": slot, "packet": packet],
                in: nil, in: .page, completionHandler: nil
            )
        }
    }

    private func routeStatus(_ state: String) {
        view?.callAsyncJavaScript("window.meshNetwork?.(state)", arguments: ["state": state],
                                  in: nil, in: .page, completionHandler: nil)
    }

    private func updateNetwork() {
        network?.close()
        network = nil
        guard sending, !origin.isEmpty else { return }
        network = NetworkRoute(endpoint: origin, onReply: { [weak self] slot, packet in
            guard let self, self.sending, self.role == slot else { return }
            self.view?.callAsyncJavaScript(
                "window.meshFrame?.(slot, slot, packet, 'ip')",
                arguments: ["slot": slot, "packet": packet], in: nil, in: .page, completionHandler: nil
            )
        }, onStatus: { [weak self] state in self?.routeStatus(state) })
    }

    func setForeground(_ active: Bool) {
        guard active != foreground else { return }
        foreground = active
        updateRadio()
        updateNetwork()
        if active { hub.report() }
    }

    private func local(_ url: URL?) -> Bool {
        guard let url, url.isFileURL else { return false }
        return url.resolvingSymlinksInPath().path == page.path
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async
        -> WKNavigationActionPolicy {
        let allowed = navigationAction.targetFrame?.isMainFrame == true && local(navigationAction.request.url)
        return allowed ? .allow : .cancel
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo) async -> Bool {
        guard frame.isMainFrame, local(frame.request.url),
              let presenter = webView.window?.rootViewController, presenter.presentedViewController == nil
        else { return false }
        return await withCheckedContinuation { result in
            let alert = UIAlertController(title: "Resetare exercițiu", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Anulează", style: .cancel) { _ in
                result.resume(returning: false)
            })
            alert.addAction(UIAlertAction(title: "Șterge", style: .destructive) { _ in
                result.resume(returning: true)
            })
            presenter.present(alert, animated: true)
        }
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, local(message.frameInfo.request.url),
              let body = message.body as? [String: Any] else { return }
        if let enabled = body["enabled"] as? Bool {
            if foreground || !enabled { hub.setRelay(enabled, endpoint: origin) }
        } else if let endpoint = body["endpoint"] as? String {
            guard endpoint.isEmpty || NetworkRoute.valid(endpoint) else {
                routeStatus("invalid")
                return
            }
            if origin != endpoint {
                origin = endpoint
                updateNetwork()
            }
            hub.setRoute(origin)
            routeStatus(endpoint.isEmpty ? "off" : "configured")
        } else if let requested = body["role"] as? Int {
            // The page repeats configure on an explicit tap of “Acordă acces”.
            if foreground, role == requested, (radio.permissionDenied || (requested == 3 && hub.denied)),
               let settings = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(settings)
                return
            }
            role = (0...3).contains(requested) ? requested : -1
            activeUntil = 0
            updateNetwork()
            updateRadio()
            hub.report()
        } else if let active = body["active"] as? Bool, let until = body["until"] as? Double,
                  let slot = body["slot"] as? Int, slot == role, (0...1).contains(slot) {
            activeUntil = active ? until / 1000 : 0
            updateRadio()
            updateNetwork()
        } else if sending, let slot = body["slot"] as? Int, slot == role,
                  let packet = body["confirmed"] as? String {
            radio.confirmed(port: slot, packet: packet)
        } else if foreground, (sending || role == 2), let port = body["port"] as? Int, port == role,
                  let slot = body["slot"] as? Int, let packet = body["packet"] as? String {
            if port == slot { network?.send(slot: slot, packet: packet) }
            radio.send(port: port, slot: slot, packet: packet)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.evaluateJavaScript("""
            Boolean(window.crypto?.subtle && window.localStorage &&
                    typeof window.meshFrame === "function" && typeof window.meshLink === "function")
            """) { [weak self] result, _ in
            if result as? Bool != true { self?.failed.wrappedValue = true }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed.wrappedValue = true
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        failed.wrappedValue = true
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        role = -1
        activeUntil = 0
        updateNetwork()
        radio.configure(-1)
        webView.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }
}
