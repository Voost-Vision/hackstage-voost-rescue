import SwiftUI
import UIKit
import WebKit

@main
struct VoostApp: App {
    @State private var failed = false

    private var page: URL? {
        guard let directory = Bundle.main.resourceURL?.appendingPathComponent("web", isDirectory: true),
              ["index.html", "style.css", "mesh.js", "app.js"].allSatisfy({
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
            configure(role) {
                window.webkit.messageHandlers.voost.postMessage({role});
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
    private var role = -1
    private var foreground = false

    init(page: URL, failed: Binding<Bool>) {
        self.page = page.resolvingSymlinksInPath()
        self.failed = failed
        super.init()
        radio.onLink = { [weak self] mask, status in
            self?.view?.callAsyncJavaScript(
                "window.meshLink?.(mask, 0, status)",
                arguments: ["mask": mask, "status": status], in: nil, in: .page, completionHandler: nil
            )
        }
        radio.onFrame = { [weak self] port, slot, packet in
            self?.view?.callAsyncJavaScript(
                "window.meshFrame?.(port, slot, packet)",
                arguments: ["port": port, "slot": slot, "packet": packet],
                in: nil, in: .page, completionHandler: nil
            )
        }
    }

    func setForeground(_ active: Bool) {
        foreground = active
        radio.configure(active ? role : -1)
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
        if let requested = body["role"] as? Int {
            // The page repeats configure on an explicit tap of “Acordă acces”.
            if foreground, role == requested, radio.permissionDenied,
               let settings = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(settings)
                return
            }
            role = (0...2).contains(requested) ? requested : -1
            if foreground { radio.configure(role) }
        } else if foreground, let port = body["port"] as? Int, port == role,
                  let slot = body["slot"] as? Int, let packet = body["packet"] as? String {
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
        radio.configure(-1)
        webView.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }
}
