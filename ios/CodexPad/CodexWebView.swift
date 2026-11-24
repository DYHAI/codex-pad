import Foundation
import SwiftUI
import UIKit
import SafariServices
import WebKit

struct CodexWebView: UIViewRepresentable {
    let url: URL
    let onHostMenuVisibilityChange: (Bool) -> Void

    init(url: URL, onHostMenuVisibilityChange: @escaping (Bool) -> Void) {
        self.url = url
        self.onHostMenuVisibilityChange = onHostMenuVisibilityChange
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(onHostMenuVisibilityChange: onHostMenuVisibilityChange)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.defaultWebpagePreferences.allowsContentJavaScript = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.add(context.coordinator, name: "shellOverlay")
        configuration.userContentController.addUserScript(
            WKUserScript(
                source: """
                (function () {
                  function mark() { document.documentElement.classList.add('native-shell'); }
                  function syncHostMenu() {
                    var visible = !document.querySelector('dialog[open]');
                    try {
                      window.webkit.messageHandlers.shellOverlay.postMessage({ visible: visible });
                    } catch (_) {}
                  }
                  function start() {
                    if (!document.documentElement) {
                      document.addEventListener('DOMContentLoaded', start, { once: true });
                      return;
                    }
                    mark();
                    new MutationObserver(syncHostMenu).observe(document.documentElement, {
                      subtree: true,
                      attributes: true,
                      attributeFilter: ['open']
                    });
                    syncHostMenu();
                  }
                  start();
                })();
                """,
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            )
        )

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = false
        if #available(iOS 16.4, *) {
            webView.isInspectable = true
        }
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        context.coordinator.webView = webView
        context.coordinator.load(url, in: webView)
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.onHostMenuVisibilityChange = onHostMenuVisibilityChange
        guard context.coordinator.currentURL != url else { return }
        context.coordinator.load(url, in: webView)
    }

    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "shellOverlay")
        webView.stopLoading()
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        weak var webView: WKWebView?
        var currentURL: URL?
        var onHostMenuVisibilityChange: (Bool) -> Void
        private var reloadObserver: NSObjectProtocol?
        private var lastExternalURL: URL?
        private var lastExternalOpenDate = Date.distantPast

        init(onHostMenuVisibilityChange: @escaping (Bool) -> Void) {
            self.onHostMenuVisibilityChange = onHostMenuVisibilityChange
            super.init()
            reloadObserver = NotificationCenter.default.addObserver(
                forName: .codexPadReload,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                self?.webView?.reload()
            }
        }

        deinit {
            if let reloadObserver {
                NotificationCenter.default.removeObserver(reloadObserver)
            }
        }

        func userContentController(
            _ userContentController: WKUserContentController,
            didReceive message: WKScriptMessage
        ) {
            guard message.name == "shellOverlay",
                  let payload = message.body as? [String: Any],
                  let visible = payload["visible"] as? Bool else { return }
            DispatchQueue.main.async { [weak self] in
                self?.onHostMenuVisibilityChange(visible)
            }
        }

        func load(_ url: URL, in webView: WKWebView) {
            currentURL = url
            webView.load(URLRequest(url: url))
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }
            if navigationAction.targetFrame == nil {
                openExternally(url, from: webView)
                decisionHandler(.cancel)
                return
            }
            if navigationAction.navigationType == .linkActivated,
               isExternalLink(url, from: webView) {
                openExternally(url, from: webView)
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }

        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            if let url = navigationAction.request.url {
                openExternally(url, from: webView)
            }
            return nil
        }

        func webView(
            _ webView: WKWebView,
            contextMenuConfigurationForElement elementInfo: WKContextMenuElementInfo,
            completionHandler: @escaping (UIContextMenuConfiguration?) -> Void
        ) {
            guard let url = elementInfo.linkURL else {
                completionHandler(nil)
                return
            }
            let configuration = UIContextMenuConfiguration(identifier: nil, previewProvider: nil) { [weak webView] _ in
                guard let webView else { return nil }
                let archive = UIAction(title: "归档到文献库", image: UIImage(systemName: "books.vertical")) { _ in
                    let literal = self.javaScriptLiteral(url.absoluteString)
                    webView.evaluateJavaScript("window.codexPadArchiveLink && window.codexPadArchiveLink(\(literal))")
                }
                let open = UIAction(title: "打开链接", image: UIImage(systemName: "safari")) { _ in
                    self.openExternally(url, from: webView)
                }
                let copy = UIAction(title: "复制链接", image: UIImage(systemName: "doc.on.doc")) { _ in
                    UIPasteboard.general.url = url
                }
                let share = UIAction(title: "分享…", image: UIImage(systemName: "square.and.arrow.up")) { _ in
                    self.share(url, from: webView)
                }
                return UIMenu(children: [archive, open, copy, share])
            }
            completionHandler(configuration)
        }

        func webView(
            _ webView: WKWebView,
            runJavaScriptAlertPanelWithMessage message: String,
            initiatedByFrame frame: WKFrameInfo,
            completionHandler: @escaping () -> Void
        ) {
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "好", style: .default) { _ in
                completionHandler()
            })
            present(alert, from: webView, fallback: completionHandler)
        }

        func webView(
            _ webView: WKWebView,
            runJavaScriptConfirmPanelWithMessage message: String,
            initiatedByFrame frame: WKFrameInfo,
            completionHandler: @escaping (Bool) -> Void
        ) {
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in
                completionHandler(false)
            })
            alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in
                completionHandler(true)
            })
            present(alert, from: webView) {
                completionHandler(false)
            }
        }

        private func present(
            _ alert: UIAlertController,
            from webView: WKWebView,
            fallback: @escaping () -> Void
        ) {
            guard let presenter = topViewController(from: webView.window?.rootViewController) else {
                fallback()
                return
            }
            presenter.present(alert, animated: true)
        }

        private func present(
            _ alert: UIAlertController,
            from webView: WKWebView,
            fallback: @escaping (Bool) -> Void
        ) {
            guard let presenter = topViewController(from: webView.window?.rootViewController) else {
                fallback(false)
                return
            }
            presenter.present(alert, animated: true)
        }

        private func topViewController(from base: UIViewController?) -> UIViewController? {
            if let presented = base?.presentedViewController {
                return topViewController(from: presented)
            }
            if let navigation = base as? UINavigationController {
                return topViewController(from: navigation.visibleViewController)
            }
            if let tabs = base as? UITabBarController {
                return topViewController(from: tabs.selectedViewController)
            }
            return base
        }

        private func isExternalLink(_ url: URL, from webView: WKWebView) -> Bool {
            guard url.scheme == "http" || url.scheme == "https" else { return false }
            return url.host != webView.url?.host
        }

        private func openExternally(_ url: URL, from webView: WKWebView) {
            guard url.scheme == "http" || url.scheme == "https" else { return }
            let now = Date()
            if lastExternalURL == url && now.timeIntervalSince(lastExternalOpenDate) < 0.8 {
                return
            }
            lastExternalURL = url
            lastExternalOpenDate = now

            guard let presenter = topViewController(from: webView.window?.rootViewController) else { return }
            let safari = SFSafariViewController(url: url)
            safari.dismissButtonStyle = .done
            safari.preferredControlTintColor = .systemBlue
            presenter.present(safari, animated: true)
        }

        private func share(_ url: URL, from webView: WKWebView) {
            guard let presenter = topViewController(from: webView.window?.rootViewController) else { return }
            let controller = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            if let popover = controller.popoverPresentationController {
                popover.sourceView = webView
                popover.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
            }
            presenter.present(controller, animated: true)
        }

        private func javaScriptLiteral(_ value: String) -> String {
            guard let data = try? JSONSerialization.data(withJSONObject: value, options: .fragmentsAllowed),
                  let literal = String(data: data, encoding: .utf8) else {
                return "\"\""
            }
            return literal
        }
    }
}
