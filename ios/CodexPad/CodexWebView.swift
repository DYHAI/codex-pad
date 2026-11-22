import SwiftUI
import UIKit
import WebKit

struct CodexWebView: UIViewRepresentable {
    let url: URL

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.defaultWebpagePreferences.allowsContentJavaScript = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.addUserScript(
            WKUserScript(
                source: "(function(){function mark(){document.documentElement.classList.add('native-shell')}if(document.documentElement){mark()}document.addEventListener('DOMContentLoaded',mark)})();",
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
        guard context.coordinator.currentURL != url else { return }
        context.coordinator.load(url, in: webView)
    }

    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        webView.stopLoading()
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        weak var webView: WKWebView?
        var currentURL: URL?
        private var reloadObserver: NSObjectProtocol?

        override init() {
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
                webView.load(URLRequest(url: url))
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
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
    }
}
