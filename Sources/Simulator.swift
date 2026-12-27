import AppKit
import WebKit
import UniformTypeIdentifiers

final class DeviceWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}

final class DisplayView: WKWebView {
    override func rightMouseDown(with event: NSEvent) {}
    override func otherMouseDown(with event: NSEvent) {}
}

@main
@MainActor
final class Simulator: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    static func main() {
        let app = NSApplication.shared
        let delegate = Simulator()
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        withExtendedLifetime(delegate) { app.run() }
    }

    private var window: DeviceWindow!
    private let hardware = HardwareView(frame: NSRect(x: 0, y: 0, width: 388, height: 752))
    private var display: DisplayView!
    private var sizeMenu = NSMenu()
    private let scales: [CGFloat] = [0, 0.75, 1, 1.25, 1.5]
    private var hasLaunched = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        buildMenu()
        window = DeviceWindow(contentRect: hardware.frame, styleMask: [.borderless, .miniaturizable],
                              backing: .buffered, defer: false)
        window.title = "iPhone 4"
        window.isReleasedWhenClosed = false
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = true
        window.contentView = hardware
        window.isMovableByWindowBackground = false
        window.collectionBehavior = [.fullScreenNone]
        window.setAccessibilityLabel("iPhone 4 simulator")
        let config = WKWebViewConfiguration()
        #if DEBUG
        if CommandLine.arguments.contains("--verify") { config.websiteDataStore = .nonPersistent() }
        #endif
        display = DisplayView(frame: .zero, configuration: config)
        display.navigationDelegate = self
        display.underPageBackgroundColor = .black
        display.allowsMagnification = false
        hardware.addSubview(display)
        hardware.onHome = { [weak self] in self?.send("home") }
        hardware.onHomeDouble = { [weak self] in self?.send("switcher") }
        hardware.onPower = { [weak self] in self?.send("power") }
        hardware.onMute = { [weak self] in self?.send("mute") }
        hardware.onVolumeUp = { [weak self] in self?.send("up") }
        hardware.onVolumeDown = { [weak self] in self?.send("down") }
        resize(to: UserDefaults.standard.object(forKey: "ScaleIndex") as? Int ?? 2)
        window.center()
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(display)
        NSApp.activate(ignoringOtherApps: true)
        let root = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true)
        display.loadFileURL(root.appendingPathComponent("index.html"), allowingReadAccessTo: root)
        #if DEBUG
        if CommandLine.arguments.contains("--verify") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 45) {
                fputs("Simulator verification timed out\n", stderr)
                exit(1)
            }
        }
        #endif
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    func applicationDidChangeScreenParameters(_ notification: Notification) {
        if window != nil { resize(to: UserDefaults.standard.object(forKey: "ScaleIndex") as? Int ?? 2) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        hasLaunched = true
        #if DEBUG
        if CommandLine.arguments.contains("--verify") {
            Task { await SmokeTest.run(webView: webView, hardware: hardware) }
        }
        #endif
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        hasLaunched = false
        webView.reload()
    }

    private func send(_ event: String) {
        guard hasLaunched else { return }
        display.evaluateJavaScript("PhoneUI.hardware('\(event)')")
    }

    private func resize(to index: Int) {
        guard scales.indices.contains(index) else { return }
        let visible = (window.screen ?? NSScreen.main)!.visibleFrame
        let maxScale = floor(min((visible.height - 12) / 752, (visible.width - 12) / 388) * 16) / 16
        let scale = index == 0 ? maxScale : min(scales[index], maxScale)
        let size = NSSize(width: round(388 * scale), height: round(752 * scale))
        let old = window.frame
        var frame = NSRect(x: round(old.midX - size.width / 2), y: round(old.midY - size.height / 2),
                           width: size.width, height: size.height)
        frame.origin.x = max(visible.minX, min(frame.origin.x, visible.maxX - size.width))
        frame.origin.y = max(visible.minY, min(frame.origin.y, visible.maxY - size.height))
        window.setFrame(frame, display: true)
        display.frame = NSRect(x: round(34 * scale), y: round(136 * scale),
                               width: 320 * scale, height: 480 * scale)
        display.pageZoom = scale
        window.invalidateShadow()
        for item in sizeMenu.items { item.state = item.tag == index ? .on : .off }
    }

    @objc private func chooseScale(_ sender: NSMenuItem) {
        resize(to: sender.tag)
        UserDefaults.standard.set(sender.tag, forKey: "ScaleIndex")
    }

    @objc private func simulate(_ sender: NSMenuItem) {
        if let event = sender.representedObject as? String { send(event) }
    }

    @objc private func saveScreenshot() {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = "iPhone 4.png"
        panel.allowedContentTypes = [.png]
        panel.beginSheetModal(for: window) { [weak self] response in
            guard let self, response == .OK, let url = panel.url else { return }
            let config = WKSnapshotConfiguration()
            config.snapshotWidth = NSNumber(value: 640 / Double(self.window.backingScaleFactor))
            self.display.takeSnapshot(with: config) { image, error in
                if let error { NSApp.presentError(error); return }
                guard let data = image?.tiffRepresentation,
                      let png = NSBitmapImageRep(data: data)?.representation(using: .png, properties: [:]) else {
                    NSApp.presentError(CocoaError(.fileWriteUnknown))
                    return
                }
                do { try png.write(to: url) } catch { NSApp.presentError(error) }
            }
        }
    }

    private func buildMenu() {
        let main = NSMenu()
        NSApp.mainMenu = main
        func submenu(_ title: String) -> NSMenu {
            let menu = NSMenu(title: title)
            main.addItem(withTitle: title, action: nil, keyEquivalent: "").submenu = menu
            return menu
        }
        let app = submenu("iPhone 4")
        app.addItem(withTitle: "About iPhone 4", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "Hide iPhone 4", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "Quit iPhone 4", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let file = submenu("File")
        file.addItem(withTitle: "Save Screenshot…", action: #selector(saveScreenshot), keyEquivalent: "s").target = self
        file.addItem(withTitle: "Close", action: #selector(NSWindow.close), keyEquivalent: "w").target = nil
        let edit = submenu("Edit")
        for (title, key, action) in [("Undo", "z", "undo:"), ("Redo", "Z", "redo:"), ("Cut", "x", "cut:"),
                                     ("Copy", "c", "copy:"), ("Paste", "v", "paste:"), ("Select All", "a", "selectAll:")] {
            edit.addItem(withTitle: title, action: Selector(action), keyEquivalent: key)
        }
        let device = submenu("Hardware")
        func command(_ title: String, _ event: String, _ key: String, _ modifiers: NSEvent.ModifierFlags = [.command]) {
            let item = device.addItem(withTitle: title, action: #selector(simulate(_:)), keyEquivalent: key)
            item.keyEquivalentModifierMask = modifiers
            item.representedObject = event
            item.target = self
        }
        command("Home", "home", "h", [.command, .shift])
        command("App Switcher", "switcher", "h", [.command, .option])
        command("Lock / Wake", "power", "l")
        device.addItem(.separator())
        command("Volume Up", "up", "=")
        command("Volume Down", "down", "-")
        command("Ring / Silent", "mute", "m", [.command, .shift])
        sizeMenu = submenu("Window")
        for (index, scale) in scales.enumerated() {
            let title = index == 0 ? "Fit to Screen" : "\(Int(scale * 100))%"
            let item = sizeMenu.addItem(withTitle: title, action: #selector(chooseScale(_:)), keyEquivalent: "\(index)")
            item.tag = index
            item.target = self
        }
        sizeMenu.addItem(.separator())
        sizeMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.miniaturize(_:)), keyEquivalent: "m")
    }
}
