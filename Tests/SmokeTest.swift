#if DEBUG
import AppKit
import WebKit

@MainActor
enum SmokeTest {
    struct Failure: LocalizedError {
        let errorDescription: String?
        init(_ message: String) { errorDescription = message }
    }

    static func run(webView: WKWebView, hardware: HardwareView, browser: MobileBrowser) async {
        let base = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
            .appendingPathComponent("build/Previews")
        func pause(_ ms: UInt64) async throws {
            try await Task.sleep(nanoseconds: ms * 1_000_000)
        }
        func check(_ script: String) async throws {
            let result = try await webView.evaluateJavaScript("(() => { \(script) })()")
            guard result as? Bool == true else { throw Failure("Failed check: \(script)\n\(String(describing: result))") }
        }
        func waitFor(_ condition: String) async throws {
            for _ in 0..<80 {
                if try await webView.evaluateJavaScript("Boolean(" + condition + ")") as? Bool == true { return }
                try await pause(250)
            }
            let map = try await webView.evaluateJavaScript("JSON.stringify(document.querySelector('.maps')?.dataset)")
            throw Failure("Timed out waiting for \(condition). State: \(String(describing: map))")
        }
        func capture(_ name: String, shell: Bool = false) async throws {
            try await pause(350)
            // WebKit may pause animations while the test window is occluded.
            try await check("""
                for (const animation of document.getAnimations()) {
                    if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
                }
                return true;
            """)
            try await pause(55)
            let image = try await browser.snapshot(of:webView)
            let size = shell ? NSSize(width:388, height:752) : NSSize(width:320,height:480)
            let bitmap = NSBitmapImageRep(bitmapDataPlanes:nil, pixelsWide:Int(size.width)*2,
                pixelsHigh:Int(size.height)*2, bitsPerSample:8, samplesPerPixel:4,
                hasAlpha:true, isPlanar:false, colorSpaceName:.deviceRGB, bytesPerRow:0, bitsPerPixel:0)!
            bitmap.size = size
            NSGraphicsContext.saveGraphicsState()
            NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:bitmap)
            if shell {
                let context = NSGraphicsContext.current!.cgContext
                context.saveGState()
                context.translateBy(x:0,y:752)
                context.scaleBy(x:388/hardware.bounds.width, y: -752/hardware.bounds.height)
                hardware.draw(hardware.bounds)
                context.restoreGState()
            }
            image.draw(in:NSRect(x:shell ? 34 : 0,y:shell ? 136 : 0,width:320,height:480))
            NSGraphicsContext.restoreGraphicsState()
            try bitmap.representation(using:.png,properties:[:])!.write(to:base.appendingPathComponent(name + ".png"))
        }
        do {
            try FileManager.default.createDirectory(at:base,withIntermediateDirectories:true)
            try await check("""
                return !!window.PhoneUI && document.querySelectorAll('#first .appIcon').length === 16
                    && document.querySelectorAll('#dock .appIcon').length === 4;
            """)
            guard MobileBrowser.destination("example.com")?.scheme == "https",
                  MobileBrowser.destination("a+b c", search:true)?.absoluteString.contains("a%2Bb%20c") == true,
                  MobileBrowser.destination("file:///private/path") == nil,
                  MobileBrowser.destination("javascript:alert(1)") == nil else {
                throw Failure("Unexpected address handling.")
            }
            if CommandLine.arguments.contains("--live-browser") {
                try await check("PhoneUI.launch('safari'); return true;")
                try await waitFor("window.browserState")
                try await pause(420)
                try await check("""
                    const input = document.querySelector('.safari input[type="text"]');
                    input.focus(); input.value='https://example.org/';
                    input.dispatchEvent(new Event('input',{bubbles:true}));
                    input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
                    return true;
                """)
                for _ in 0..<80 {
                    if browser.visiblePage?.title == "Example Domain" { break }
                    try await pause(250)
                }
                guard let remote = browser.visiblePage, remote.title == "Example Domain",
                      remote.url?.host == "example.org" else { throw Failure("External page failed to load") }
                let hasBridge = try await remote.evaluateJavaScript(
                    "!!(window.webkit?.messageHandlers?.maps || window.webkit?.messageHandlers?.browser)")
                guard hasBridge as? Bool == false else { throw Failure("Simulator bridge leaked into Safari") }
                try await capture("SafariLive")
                func tap(_ key:String) async throws {
                    let selector = ".safari [data-key=\"\(key)\"]"
                    try await waitFor("document.querySelector('\(selector)')")
                    try await check("document.querySelector('\(selector)').click(); return true;")
                    try await pause(120)
                }
                try await tap("share")
                try await tap("add")
                try await tap("save")
                try await tap("book")
                try await waitFor("document.querySelector('.ex-sheet').textContent.includes('Example Domain')")
                try await tap("done")
                try await tap("pages")
                try await waitFor("document.querySelector('.ex-sheet img[src^=\"data:image/jpeg\"]')?.naturalWidth > 0")
                try await capture("SafariPages")
                try await tap("new")
                try await waitFor("document.querySelector('.safari [data-key=pages] b').textContent === '2'")
                try await tap("pages")
                try await tap("tab-0")
                guard browser.visiblePage === remote else { throw Failure("Safari lost the original page") }
                try await tap("pages")
                try await tap("close-1")
                try await tap("done")
                try await waitFor("document.querySelector('.safari [data-key=pages] b').textContent === ''")
                try await check("PhoneUI.hardware('power'); return true;")
                try await pause(250)
                guard browser.visiblePage == nil else { throw Failure("Web page visible over lock screen") }
                print("Verified real Safari navigation, bookmarks, page previews, tab switching, isolation and screen locking.")
                exit(0)
            }
            if CommandLine.arguments.contains("--live-maps") {
                try await check("PhoneUI.launch('maps'); return !!document.querySelector('.map-bed');")
                try await waitFor("document.querySelector('.maps').dataset.map === 'ready'")
                try await capture("Cupertino")
                try await check("""
                    const search = document.querySelector('.map-search input');
                    search.value = 'Tokyo';
                    document.querySelector('.map-go').click();
                    return true;
                """)
                try await waitFor("document.querySelector('.map-rows button')")
                try await check("document.querySelector('.map-rows button').click(); return true;")
                try await waitFor("document.querySelector('.maps').dataset.map === 'ready'")
                try await capture("Tokyo")
                try await check("""
                    document.querySelector('.map-book').click();
                    document.querySelector('.map-rows button:nth-child(2)').click();
                    return true;
                """)
                try await waitFor("document.querySelector('.maps').dataset.map === 'ready'")
                try await capture("HongKong")
                // The verification host always supplies a denial followed by a public test location.
                try await check("document.querySelector('.map-locate').onclick({isTrusted:true}); return true;")
                try await waitFor("document.querySelector('.map-message').textContent.includes('Location Services')")
                try await check("document.querySelector('.map-locate').onclick({isTrusted:true}); return true;")
                try await waitFor("document.querySelector('.map-blue-dot')")
                try await waitFor("document.querySelector('.maps').dataset.map === 'ready'")
                try await capture("TestLocation")
                try await check("""
                    document.querySelector('.map-fold').click();
                    document.querySelector('.map-shade [data-action=world]').click();
                    return true;
                """)
                try await waitFor("document.querySelector('.maps').dataset.map === 'ready'")
                try await capture("World")
                print("Verified live map tiles, search and bookmarks.")
                exit(0)
            }
            try await capture("Home",shell:true)
            try await capture("Screen")
            let images = Artwork.importFiles([base.appendingPathComponent("Screen.png")],screenshot:true)
            guard images.count == 19, images["calendar"] == nil, let sample = images["maps"],
                  NSBitmapImageRep(data:sample)?.pixelsWide == 114 else { throw Failure("Incorrect artwork crop") }
            try await check("""
                PhoneUI.setArtwork({maps:'data:image/png;base64,\(sample.base64EncodedString())'});
                const ok = document.querySelector('[data-id=maps] .art').style.backgroundImage.includes("data:image/png");
                PhoneUI.setArtwork({});
                return ok && document.querySelector('[data-id=maps] .art').style.backgroundImage.includes("maps.svg");
            """)
            try await check("""
                document.querySelector('#dots button:last-child').click();
                return document.querySelector('#dots button:last-child').classList.contains('selected');
            """)
            try await capture("Utilities")
            try await check("""
                document.querySelector('#second [data-id=utilities]').click();
                return !document.querySelector('#folder').hidden;
            """)
            try await capture("Folder")
            try await check("""
                PhoneUI.home(); PhoneUI.home(); PhoneUI.home();
                const input = document.querySelector('#query');
                input.value = 'cal'; input.dispatchEvent(new Event('input'));
                return document.querySelectorAll('#results button').length === 2;
            """)
            try await capture("Spotlight")
            try await check("""
                PhoneUI.home(); PhoneUI.hardware('power'); PhoneUI.hardware('home');
                return document.querySelector('#sleep').hidden && !document.querySelector('#lock').hidden;
            """)
            try await capture("Lock",shell:true)
            try await check("""
                const pointer = (type,x,y,target=document) => target.dispatchEvent(
                    new PointerEvent(type,{bubbles:true,clientX:x,clientY:y}));
                pointer('pointerdown',46,430,document.querySelector('#slider'));
                pointer('pointermove',213,430); pointer('pointerup',213,430);
                pointer('pointerdown',160,5,document.querySelector('#status'));
                pointer('pointermove',160,310); pointer('pointerup',160,310);
                return document.querySelector('#lock').hidden &&
                    document.querySelector('#shade').style.transform.includes('0');
            """)
            try await capture("Shade")
            try await check("PhoneUI.home(); return true;")
            let ids = try await webView.evaluateJavaScript("Object.keys(PhoneUI.names).filter(x => x !== 'utilities')") as! [String]
            for id in ids {
                try await check("""
                    PhoneUI.launch('\(id)');
                    const app = document.querySelector('#app');
                    return !app.hidden && !!app.firstElementChild;
                """)
                try await capture(id)
                try await check("""
                    const app = document.querySelector('#app'), rect = app.getBoundingClientRect();
                    return Number(getComputedStyle(app).opacity) === 1 && rect.height === (app.querySelector('.me-camera') ? 480 : 460) &&
                        app.contains(document.elementFromPoint(160,240)) || 'App not visible: \(id)';
                """)
                if id == "calculator" {
                    try await check("""
                        for (const key of ['8','×','7','='])
                            document.querySelector('#app [data-arg="'+key+'"]').click();
                        return document.querySelector('#app output').textContent === '56';
                    """)
                }
                if id == "settings" {
                    try await check("""
                        const airplane = document.querySelector('#app [data-action="toggle:airplane"]');
                        airplane.click();
                        const off = document.querySelector('#wifi').style.display === 'none';
                        document.querySelector('#app [data-action="toggle:airplane"]').click();
                        return off && !PhoneUI.settings.airplane && PhoneUI.settings.wifi;
                    """)
                }
                if id == "camera" {
                    try await check("""
                        PhoneUI.hardware('up');
                        document.querySelector('#app [data-media="latest"]').click();
                        return !!document.querySelector('#app .me-photos');
                    """)
                }
            }
            try await check("""
                PhoneUI.home(); PhoneUI.hardware('switcher');
                return document.querySelectorAll('#switcher .appIcon').length === 12;
            """)
            try await capture("Switcher")
            try await check("""
                PhoneUI.home(); PhoneUI.configure({percent:true,clock24:true}); PhoneUI.hardware('up');
                return !document.querySelector('#percent').hidden && !document.querySelector('#hud').hidden;
            """)
            try await capture("Volume")
            try await check("""
                const tray = document.querySelector('#switcher');
                return tray.inert && getComputedStyle(tray).visibility === 'hidden' &&
                    !document.elementsFromPoint(42,464).some(el => tray.contains(el));
            """)
            print("Verified home, pages, folder, search, lock, notifications, \(ids.count) apps, app switcher and volume.")
            exit(0)
        } catch {
            fputs("Verification failed: \(error as NSError)\n",stderr)
            exit(1)
        }
    }
}
#endif
