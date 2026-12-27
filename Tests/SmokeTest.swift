#if DEBUG
import AppKit
import WebKit

@MainActor
enum SmokeTest {
    struct Failure: LocalizedError {
        let errorDescription: String?
        init(_ message: String) { errorDescription = message }
    }

    static func run(webView: WKWebView, hardware: HardwareView) async {
        let base = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
            .appendingPathComponent("build/Previews")
        func pause(_ ms: UInt64) async throws {
            try await Task.sleep(nanoseconds: ms * 1_000_000)
        }
        func check(_ script: String) async throws {
            let result = try await webView.evaluateJavaScript("(() => { \(script) })()")
            guard result as? Bool == true else { throw Failure("Failed check: \(script)\n\(String(describing: result))") }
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
            let config = WKSnapshotConfiguration()
            config.snapshotWidth = NSNumber(value: 640 / Double(webView.window!.backingScaleFactor))
            let image = try await webView.takeSnapshot(configuration: config)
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
            try await capture("Home",shell:true)
            try await capture("Screen")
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
                    return Number(getComputedStyle(app).opacity) === 1 && rect.height === 460 &&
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
            print("Verified home, pages, folder, search, lock, notifications, \(ids.count) apps, app switcher and volume.")
            exit(0)
        } catch {
            fputs("Verification failed: \(error as NSError)\n",stderr)
            exit(1)
        }
    }
}
#endif
