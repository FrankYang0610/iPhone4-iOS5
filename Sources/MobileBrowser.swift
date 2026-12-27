import AppKit
import WebKit

/// The local shell draws the toolbars. Each remote page gets a separate WebKit
/// configuration with no script handlers, local files or simulator data store.
@MainActor
final class MobileBrowser: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    @MainActor private final class Tab {
        let page: WKWebView
        var error = ""
        var attemptedURL: URL?
        var observations: [NSKeyValueObservation] = []
        init(_ page: WKWebView) { self.page = page }
        var url: String {
            if !error.isEmpty, let attemptedURL { return attemptedURL.absoluteString }
            return page.url?.absoluteString ?? attemptedURL?.absoluteString ?? "about:blank"
        }
        var title: String {
            if !error.isEmpty { return "Cannot Open Page" }
            if let title = page.title, !title.isEmpty { return String(title.prefix(250)) }
            return page.url?.host ?? attemptedURL?.host ?? "Untitled"
        }
    }

    private let session = WKWebsiteDataStore.nonPersistent()
    private weak var shell: WKWebView?
    private var tabs: [Tab] = []
    private var index = 0
    private var mounted = false
    private var covered = false
    private var suspended = false
    private var updateScheduled = false
    private var current: Tab? { tabs.indices.contains(index) ? tabs[index] : nil }

    var visiblePage: WKWebView? {
        guard mounted, !covered, !suspended, let tab = current, tab.error.isEmpty,
              tab.url != "about:blank" else { return nil }
        return tab.page
    }

    static func destination(_ input: String, search: Bool = false) -> URL? {
        let text = input.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !text.isEmpty, text.count <= 8192 else { return nil }
        if !search && text == "about:blank" { return URL(string:text) }
        let first = String(text.prefix { $0 != "/" && $0 != "?" && $0 != "#" })
        let explicit = text.lowercased().hasPrefix("https://") || text.lowercased().hasPrefix("http://")
        if !search, !explicit, first.contains(":"),
           first.range(of:"^[a-zA-Z][a-zA-Z0-9+.-]*:(?![0-9]+$)",options:.regularExpression) != nil { return nil }
        let isHost = first.contains(".") || first.hasPrefix("localhost") || first.hasPrefix("[")
        if search || (!explicit && (!isHost || first.contains(" "))) {
            var components = URLComponents(string:"https://www.google.com/search")
            components?.queryItems = [URLQueryItem(name:"q",value:text)]
            let encoded = components?.percentEncodedQuery
            components?.percentEncodedQuery = encoded?.replacingOccurrences(of:"+",with:"%2B")
            return components?.url
        }
        let address = (explicit ? "" : "https://") + text.replacingOccurrences(of:" ",with:"%20")
        guard let url = URL(string:address), let host = url.host, !host.isEmpty,
              url.user == nil, url.password == nil, allowed(url) else { return nil }
        return url
    }

    private static func allowed(_ url: URL) -> Bool {
        url.absoluteString == "about:blank" || ["https","http"].contains(url.scheme?.lowercased() ?? "")
    }

    func snapshot(of display: WKWebView) async throws -> NSImage {
        let config = WKSnapshotConfiguration()
        config.snapshotWidth = NSNumber(value: 640 / Double(display.window?.backingScaleFactor ?? 2))
        let base = try await display.takeSnapshot(configuration:config)
        guard let page = visiblePage else { return base }
        let content = try await page.takeSnapshot(configuration:config)
        guard visiblePage === page else { return base }
        let pixels = NSBitmapImageRep(bitmapDataPlanes:nil, pixelsWide:640, pixelsHigh:960,
            bitsPerSample:8, samplesPerPixel:4, hasAlpha:true, isPlanar:false,
            colorSpaceName:.deviceRGB, bytesPerRow:0, bitsPerPixel:0)!
        pixels.size = NSSize(width:320,height:480)
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:pixels)
        base.draw(in:NSRect(x:0,y:0,width:320,height:480))
        content.draw(in:NSRect(x:0,y:44,width:320,height:356))
        NSGraphicsContext.restoreGraphicsState()
        let result = NSImage(size:pixels.size)
        result.addRepresentation(pixels)
        return result
    }

    func layout() {
        guard let shell, let hardware = shell.superview else { return }
        let rect = shell.frame
        let scale = rect.width / 320
        let visible = visiblePage
        for tab in tabs {
            let page = tab.page
            if page !== visible {
                if page.superview != nil {
                    page.pauseAllMediaPlayback(completionHandler:nil)
                    page.removeFromSuperview()
                }
                continue
            }
            page.frame = NSRect(x:rect.minX, y:rect.minY + 80*scale, width:rect.width, height:356*scale)
            if page.pageZoom != scale { page.pageZoom = scale }
            if page.superview == nil { hardware.addSubview(page, positioned:.above, relativeTo:shell) }
        }
    }

    func hide() {
        mounted = false
        layout()
    }

    private func notify() {
        guard mounted, !updateScheduled else { return }
        updateScheduled = true
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.updateScheduled = false
            guard self.mounted, let tab = self.current else { return }
            self.layout()
            let page = tab.page
            let state: [String:Any] = [
                "index": self.index, "url": tab.url, "title": tab.title, "error": tab.error,
                "tabs": self.tabs.map { ["title": $0.title, "url": $0.url] },
                "canBack": page.canGoBack, "canForward": page.canGoForward,
                "loading": page.isLoading, "progress": page.estimatedProgress
            ]
            self.shell?.callAsyncJavaScript("window.browserState?.(state)",
                arguments:["state":state], in:nil, in:.page, completionHandler:nil)
        }
    }

    @discardableResult
    private func newTab() -> Bool {
        guard tabs.count < 8 else { return false }
        let config = WKWebViewConfiguration()
        config.websiteDataStore = session
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.mediaTypesRequiringUserActionForPlayback = .all
        let page = WKWebView(frame:NSRect(x:0,y:0,width:320,height:356),configuration:config)
        page.appearance = NSAppearance(named:.aqua)
        page.navigationDelegate = self
        page.allowsBackForwardNavigationGestures = true
        page.allowsMagnification = true
        page.underPageBackgroundColor = .white
        let tab = Tab(page)
        func watch<T>(_ path: KeyPath<WKWebView,T>) {
            tab.observations.append(page.observe(path,options:[.new]) { [weak self] _,_ in
                Task { @MainActor in self?.notify() }
            })
        }
        watch(\.title)
        watch(\.url)
        watch(\.isLoading)
        watch(\.estimatedProgress)
        watch(\.canGoBack)
        watch(\.canGoForward)
        tabs.append(tab)
        index = tabs.count-1
        return true
    }

    private func load(_ request: URLRequest) {
        guard let tab = current else { return }
        tab.error = ""
        tab.attemptedURL = request.url
        tab.page.load(request)
        notify()
    }

    // Only the bundled page chooser receives these transient thumbnails. A tab may
    // close or navigate while WebKit is rendering its snapshot.
    private func preview(_ index: Int, reply: @escaping (Any?,String?) -> Void) {
        guard covered, tabs.indices.contains(index) else { return reply("", nil) }
        let tab = tabs[index]
        let address = tab.url
        guard address != "about:blank", tab.error.isEmpty else { return reply("", nil) }
        let config = WKSnapshotConfiguration()
        config.snapshotWidth = 224
        config.afterScreenUpdates = false
        tab.page.takeSnapshot(with: config) { [weak self, weak tab] image, _ in
            guard let self, self.mounted, self.covered, let tab,
                  self.tabs.indices.contains(index), self.tabs[index] === tab,
                  address == tab.url, let data = image?.tiffRepresentation,
                  let bitmap = NSBitmapImageRep(data: data),
                  let jpeg = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.85])
            else { return reply("", nil) }
            reply("data:image/jpeg;base64," + jpeg.base64EncodedString(), nil)
        }
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping (Any?,String?) -> Void) {
        guard let view = message.webView, message.frameInfo.isMainFrame,
              view.url?.standardizedFileURL == MapServices.page.standardizedFileURL,
              let body = message.body as? [String:Any], let action = body["action"] as? String else {
            return reply(false,nil)
        }
        if action == "open" {
            shell = view
            mounted = true
            suspended = false
            covered = false
            if tabs.isEmpty { newTab() }
        }
        guard mounted, view === shell, let tab = current else { return reply(false,nil) }
        if action == "preview", let i = body["index"] as? Int {
            return preview(i, reply: reply)
        }
        defer { notify() }
        switch action {
        case "open":
            // A link from another built-in app can reuse a blank page.
            if let link = body["url"] as? String, let url = Self.destination(link), url.scheme == "https" {
                if tab.url != "about:blank" { newTab() }
                load(URLRequest(url: url))
            }
        case "home": hide()
        case "cover": covered = body["value"] as? Bool ?? false
        case "suspend": suspended = body["value"] as? Bool ?? false
        case "go","search":
            guard let text = body["text"] as? String,
                  let url = Self.destination(text,search:action == "search") else {
                tab.error = "Enter a valid web address or search term."
                return reply(false,nil)
            }
            load(URLRequest(url:url))
        case "back":
            tab.error = ""
            tab.page.goBack()
        case "forward":
            tab.error = ""
            tab.page.goForward()
        case "stop": tab.page.stopLoading()
        case "reload":
            if !tab.error.isEmpty, let retry = tab.attemptedURL { load(URLRequest(url:retry)) }
            else { tab.error = ""; tab.page.reload() }
        case "new":
            if !newTab() { return reply(false,nil) }
        case "select","close":
            guard let i = body["index"] as? Int, tabs.indices.contains(i) else { return reply(false,nil) }
            if action == "select" { index = i }
            else {
                let retired = tabs.remove(at:i)
                retired.page.navigationDelegate = nil
                retired.page.stopLoading()
                retired.page.removeFromSuperview()
                if index > i || index == tabs.count { index = max(0,index-1) }
                if tabs.isEmpty { newTab() }
            }
        default: return reply(false,nil)
        }
        layout()
        reply(true,nil)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url, Self.allowed(url) else { return decisionHandler(.cancel) }
        if navigationAction.targetFrame == nil {
            if webView === visiblePage && navigationAction.navigationType == .linkActivated {
                newTab()
                load(navigationAction.request)
            }
            return decisionHandler(.cancel)
        }
        if navigationAction.targetFrame?.isMainFrame == true,
           let tab = tabs.first(where: { $0.page === webView }) {
            tab.error = ""
            tab.attemptedURL = url
            notify()
        }
        decisionHandler(.allow)
    }

    private func failed(_ page: WKWebView, _ error: Error) {
        let failure = error as NSError
        guard !(failure.domain == NSURLErrorDomain && failure.code == NSURLErrorCancelled),
              let tab = tabs.first(where: { $0.page === page }) else { return }
        tab.error = failure.localizedDescription
        notify()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        failed(webView,error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(webView,error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard let tab = tabs.first(where: { $0.page === webView }) else { return }
        tab.error = "The web page stopped responding. Tap Reload to try again."
        notify()
    }
}
