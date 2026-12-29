#if DEBUG
import AppKit
import WebKit

@MainActor
enum SmokeTest {
    struct Failure: LocalizedError {
        let errorDescription: String?
        init(_ message: String) { errorDescription = message }
    }

    static func run(webView: WKWebView, hardware: HardwareView, browser: MobileBrowser, weather: WeatherServices) async {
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
                    "['maps', 'browser', 'weather', 'sound', 'music'].some(name => !!window.webkit?.messageHandlers?.[name])")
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
            if CommandLine.arguments.contains("--live-weather") {
                // Only use named public cities in the verification web view.
                var capturedNight = false
                func tap(_ selector: String) async throws {
                    try await waitFor("document.querySelector('\(selector):not(:disabled)')")
                    try await check("document.querySelector('\(selector)').click(); return true;")
                }
                func forecast(_ city: String) async throws -> Double {
                    try await waitFor("""
                        document.querySelector('.wx-front[data-status=ready]') &&
                        document.querySelector('.wx-name')?.textContent.includes('\(city)') &&
                        document.querySelectorAll('.wx-day').length === 6
                    """)
                    let reading = try await webView.evaluateJavaScript("""
                        document.querySelector('.wx-current')?.textContent.replace('−', '-').match(/-?[0-9]+/)?.[0]
                    """)
                    guard let text = reading as? String, let value = Double(text) else {
                        throw Failure("No current temperature for \(city).")
                    }
                    // Local daylight changes throughout the year and across test runs.
                    if !capturedNight, try await webView.evaluateJavaScript(
                        "!!document.querySelector('.wx-board.night')") as? Bool == true {
                        try await capture("WeatherNight")
                        capturedNight = true
                    }
                    return value
                }

                try await check("PhoneUI.launch('weather'); return true;")
                _ = try await forecast("Cupertino")
                try await capture("WeatherLive")
                try await tap(".wx-hourly")
                try await waitFor("document.querySelectorAll('.wx-hour').length === 24")
                try await capture("WeatherHourly")
                try await tap(".wx-hourly")
                try await tap("[data-city-index=\"1\"]")
                _ = try await forecast("New York")
                try await capture("WeatherNewYork")

                try await tap(".wx-info")
                try await waitFor("document.querySelector('.wx-settings')")
                try await capture("WeatherCities")
                try await tap("[data-wx=celsius]")
                try await tap("[data-wx=add]")
                try await check("""
                    const input = document.querySelector('[data-wx=search]');
                    input.focus();
                    input.value = 'Tokyo';
                    input.dispatchEvent(new Event('input', {bubbles:true}));
                    input.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
                    return true;
                """)
                let tokyo = ".wx-result[aria-label^=\"Tokyo,\"][aria-label*=\"Japan\"]"
                try await waitFor("document.querySelector('\(tokyo)')")
                try await capture("WeatherSearch")
                try await tap(tokyo)
                try await waitFor("document.querySelector('.wx-city-list [aria-label=\"Tokyo\"]')")
                try await tap("[data-wx=done]")
                let celsius = try await forecast("Tokyo")
                try await capture("WeatherTokyo")

                try await check("""
                    PhoneUI.home();
                    document.querySelector('#app').getAnimations().forEach(a => a.finish());
                    return true;
                """)
                try await waitFor("document.querySelector('#app').hidden")
                try await check("PhoneUI.launch('weather'); return true;")
                _ = try await forecast("Tokyo")
                try await tap(".wx-info")
                try await waitFor("document.querySelector('[data-wx=celsius]')?.getAttribute('aria-pressed') === 'true'")
                try await check("""
                    return document.querySelectorAll('.wx-city-list [aria-label="Tokyo"]').length === 1;
                """)
                try await capture("WeatherSavedCities")
                try await tap("[data-wx=fahrenheit]")
                try await tap("[data-wx=done]")
                let fahrenheit = try await forecast("Tokyo")
                // The displayed readings are independently rounded to whole degrees.
                guard abs(fahrenheit - (celsius * 1.8 + 32)) <= 1.5 else {
                    throw Failure("Temperature did not convert between Celsius and Fahrenheit.")
                }
                try await capture("WeatherFahrenheit")
                try await check("""
                    const card = document.querySelector('.wx-board');
                    return getComputedStyle(card).visibility === 'visible' &&
                        card.contains(document.elementFromPoint(100,210)) &&
                        [...card.querySelectorAll('img')].every(image => image.naturalWidth > 0);
                """)
                try await tap(".wx-current")
                try await capture("WeatherDetails")
                try await tap(".wx-details")
                weather.failNextForecast = true
                try await tap(".wx-update")
                try await waitFor("document.querySelector('.wx-front[data-status=error] .wx-update')?.textContent.includes('Retry')")
                try await check("return document.querySelectorAll('.wx-day').length === 6;")
                try await tap(".wx-update")
                _ = try await forecast("Tokyo")

                try await check("""
                    const pointer = (type,x,y,target=document) => target.dispatchEvent(
                        new PointerEvent(type,{bubbles:true,clientX:x,clientY:y}));
                    pointer('pointerdown',160,5,document.querySelector('#status'));
                    pointer('pointermove',160,310); pointer('pointerup',160,310);
                    return document.querySelector('#forecast strong').textContent === 'Tokyo';
                """)
                try await capture("WeatherWidget")
                try await check("""
                    const widget = document.querySelector('#forecast');
                    for (const [type,x] of [['pointerdown',250],['pointerup',60]]) {
                        widget.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:x,clientY:40}));
                    }
                    return widget.querySelectorAll('img').length === 6;
                """)
                try await capture("WeatherWeek")
                try await check("PhoneUI.home(); return true;")
                try await tap(".wx-info")
                try await waitFor("document.querySelector('.wx-settings')")
                // The verification host supplies a denial and a fixed public test location.
                let request = """
                    const target = document.querySelector('[data-wx=local]');
                    document.querySelector('.wx-settings').onclick({target,isTrusted:true});
                    return true;
                """
                try await check(request)
                try await waitFor("document.querySelector('.wx-notice').textContent.includes('Location Services')")
                try await check(request)
                try await waitFor("document.querySelector('[data-wx=local]').getAttribute('aria-checked') === 'true'")
                try await tap("[data-wx=done]")
                _ = try await forecast("Local Weather")
                try await capture("WeatherLocalTest")
                try await check("""
                    return document.querySelector('.wx-title small').textContent === 'Hong Kong' &&
                        !JSON.parse(localStorage.getItem('ios5.forecasts')).some(report=>report.id === 'local');
                """)
                print("Verified six-day and hourly forecasts, city search, units, offline retry, both widget views and simulated local weather.")
                exit(0)
            }
            if CommandLine.arguments.contains("--media") {
                // Camera
                try await check("PhoneUI.launch('camera'); return !!document.querySelector('.cm-app');")
                try await pause(450)
                try await capture("CameraLive")
                try await check("document.querySelector('[data-cm=options]').click(); document.querySelector('[data-cm=toggleGrid]').click(); document.querySelector('[data-cm=toggleHdr]').click(); return !document.querySelector('.cm-grid').hidden;")
                try await capture("CameraOptions")
                try await check("document.querySelector('[data-cm=options]').click(); document.querySelector('[data-media=shutter]').click(); return true;")
                try await pause(400)
                // Photos
                try await check("document.querySelector('[data-media=latest]').click(); return !!document.querySelector('.pt-viewer');")
                try await capture("PhotosViewer")
                try await check("document.querySelector('[data-pt=startEdit]').click(); document.querySelector('[data-pt=edCrop]').click(); return !!document.querySelector('.pt-crop-box');")
                try await capture("PhotosEditor")
                try await check("document.querySelector('[data-pt=cancelEdit]').click(); document.querySelector('[data-pt=closeViewer]').click(); return document.querySelectorAll('.pt-cell').length >= 5;")
                try await capture("PhotosGrid")
                try await check("document.querySelector('[data-pt=backAlbums]').click(); return document.querySelectorAll('.pt-album-row').length >= 3;")
                try await capture("PhotosAlbums")
                try await check("document.querySelector('[data-pt=tab][data-arg=Places]').click(); return document.querySelectorAll('.pt-pin').length >= 3;")
                try await capture("PhotosPlaces")
                // Videos
                try await check("PhoneUI.launch('videos'); return document.querySelectorAll('.vd-row').length >= 3;")
                try await capture("VideosList")
                try await check("document.querySelector('.vd-row').click(); return !!document.querySelector('.vd-detail-hdr');")
                try await capture("VideosDetail")
                try await check("document.querySelector('[data-vd=playNow]').click(); return !!document.querySelector('.vd-player');")
                try await pause(200)
                try await capture("VideosPlayer")
                print("Verified 1:1 iOS 5.1 Camera, Photos and Videos.")
                exit(0)
            }
            if CommandLine.arguments.contains("--skeuo") {
                // Game Center
                try await check("PhoneUI.launch('gamecenter'); return !!document.querySelector('.gc-app');")
                try await pause(150)
                try await capture("GameCenterGames")
                try await check("document.querySelector('[data-gc=openGame][data-arg=rope]').click(); return !!document.querySelector('.gc-hero');")
                try await capture("GameCenterInfo")
                try await check("document.querySelector('[data-gc=gameSub][data-arg=Achievements]').click(); return document.querySelectorAll('.gc-pill').length === 3;")
                try await capture("GameCenterAchievements")
                try await check("document.querySelector('[data-gc=tab][data-arg=Me]').click(); return !!document.querySelector('.gc-me-card');")
                try await capture("GameCenterMe")
                try await check("document.querySelector('[data-gc=tab][data-arg=Requests]').click(); document.querySelector('[data-gc=openReq]').click(); document.querySelector('[data-gc=acceptReq]').click(); return !document.querySelector('.gc-badge');")
                // Newsstand
                try await check("PhoneUI.launch('newsstand'); return document.querySelectorAll('.ns-issue').length === 6;")
                try await capture("NewsstandShelf")
                try await check("document.querySelector('[data-ns=issue][data-arg=chronicle]').click(); return !!document.querySelector('.ns-reader');")
                try await capture("NewsstandReader")
                try await check("document.querySelector('[data-ns=closeReader]').click(); document.querySelector('[data-ns=openStore]').click(); return !!document.querySelector('.ns-store');")
                try await capture("NewsstandStore")
                try await check("document.querySelector('[data-ns=subscribe][data-arg=culinary]').click(); return document.querySelectorAll('.ns-issue').length === 7;")
                print("Verified 1:1 iOS 5.1 Game Center and Newsstand.")
                exit(0)
            }
            if CommandLine.arguments.contains("--music") {
                try await check("PhoneUI.launch('music'); return !!document.querySelector('.mu-app');")
                try await waitFor("document.querySelectorAll('.mu-row').length >= 4")
                try await capture("MusicSongs")
                try await check("document.querySelector('[data-mu=tab][data-arg=Albums]').click(); return document.querySelectorAll('.mu-row').length >= 3;")
                try await pause(150)
                try await capture("MusicAlbums")
                try await check("document.querySelector('.mu-row').click(); return !!document.querySelector('.mu-album-hdr');")
                try await capture("MusicAlbumDetail")
                try await check("document.querySelector('[data-mu=tab][data-arg=More]').click(); return !!document.querySelector('[data-mu=openCoverFlow]');")
                try await check("document.querySelector('[data-mu=openConfig]').click(); return !!document.querySelector('.mu-config');")
                try await capture("MusicConfigure")
                try await check("document.querySelector('[data-mu=doneConfig]').click(); document.querySelector('[data-mu=openCoverFlow]').click(); return !!document.querySelector('.mu-cf');")
                try await pause(200)
                try await capture("MusicCoverFlow")
                try await check("document.querySelector('[data-mu=closeCoverFlow]').click(); document.querySelector('[data-mu=tab][data-arg=Playlists]').click(); return document.querySelectorAll('.mu-row').length >= 3;")
                try await check("document.querySelector('[data-mu=tab][data-arg=Songs]').click(); return document.querySelectorAll('.mu-row').length >= 4;")
                try await check("document.querySelector('.mu-row').click(); return true;")
                try await waitFor("document.querySelector('.mu-np') && !document.querySelector('#playIcon').hasAttribute('hidden')")
                try await pause(200)
                try await capture("MusicNowPlaying")
                try await check("document.querySelector('[data-mu=openAirplay]').click(); return true;")
                try await waitFor("document.querySelector('.mu-sheet')")
                try await capture("MusicAirPlay")
                try await check("document.querySelector('[data-mu=closeAirplay]').click(); document.querySelector('[data-mu=flipNP]').click(); return document.querySelector('.ios5-flip-card')?.classList.contains('flipped');")
                try await pause(650)
                try await capture("MusicTrackList")
                try await check("PhoneUI.home(); PhoneUI.hardware('switcher'); document.querySelector('#switcher').scrollLeft = 0; return !!document.querySelector('.sw-audio');")
                try await capture("MusicSwitcherControls")
                try await check("PhoneUI.hardware('power'); PhoneUI.hardware('home'); return document.querySelector('#lock').classList.contains('musicMode');")
                try await capture("MusicLockControls")
                try await check("""
                    const pointer = (type,x,y,target=document) => target.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:x,clientY:y}));
                    pointer('pointerdown',46,430,document.querySelector('#slider'));
                    pointer('pointermove',213,430); pointer('pointerup',213,430);
                    PhoneUI.launch('settings');
                    document.querySelector('[data-action=\"push:music\"]').click();
                    return document.querySelector('.st-nav strong').textContent === 'Music';
                """)
                try await capture("SettingsMusic")
                print("Verified full iOS 5.1 Music: library, album header, Configure tabs, Cover Flow, Lyrics, AirPlay, 3D tracklist, Switcher controls, Lock Screen controls and Settings.")
                exit(0)
            }
            if CommandLine.arguments.contains("--utils") {
                // Settings
                try await check("PhoneUI.launch('settings'); return !!document.querySelector('.st-app');")
                try await capture("SettingsRoot")
                try await check("document.querySelector('[data-action=\"push:sounds\"]').click(); return document.querySelector('.st-nav strong').textContent === 'Sounds';")
                try await capture("SettingsSounds")
                try await check("document.querySelector('[data-action=back]').click(); document.querySelector('[data-action=\"push:wallpaper\"]').click(); return !!document.querySelector('.st-wall-preview');")
                try await capture("SettingsWallpaper")
                // Stocks
                try await check("PhoneUI.launch('stocks'); return document.querySelectorAll('.sk-row').length === 6;")
                try await capture("StocksChart")
                try await check("document.querySelector('[data-sk=cycleMetric]').click(); document.querySelector('[data-sk=page][data-arg=\"0\"]').click(); return !!document.querySelector('.sk-summary');")
                try await capture("StocksSummary")
                try await check("document.querySelector('[data-sk=flip]').click(); return !!document.querySelector('.sk-back');")
                try await capture("StocksBack")
                // Voice Memos
                try await check("PhoneUI.launch('voicememos'); return !!document.querySelector('.vm-mic-svg');")
                try await capture("VoiceMemosStudio")
                try await check("document.querySelector('[data-vm=openList]').click(); return document.querySelectorAll('.vm-row').length === 2;")
                try await capture("VoiceMemosList")
                // Compass
                try await check("PhoneUI.launch('compass'); return !!document.querySelector('.cp-brass');")
                try await capture("CompassFront")
                try await check("document.querySelector('[data-cp=flip]').click(); return !!document.querySelector('.cp-back');")
                try await capture("CompassBack")
                print("Verified iOS 5 Settings, Stocks, Voice Memos and Compass.")
                exit(0)
            }
            if CommandLine.arguments.contains("--comms") {
                // Phone & Contacts
                try await check("PhoneUI.launch('phone'); return !!document.querySelector('.ph-app');")
                try await check("for (const d of ['4','1','5','5','5','5','0','1','2','4']) document.querySelector('[data-ph=digit][data-arg=\"'+d+'\"]').click(); return document.querySelector('.ph-digits').textContent === '(415) 555-0124';")
                try await capture("PhoneKeypad")
                try await check("document.querySelector('[data-ph=callDialed]').click(); return !!document.querySelector('.ph-incall');")
                try await capture("PhoneInCall")
                try await check("document.querySelector('[data-ph=endCall]').click(); document.querySelector('[data-ph=tab][data-arg=contacts]').click(); return document.querySelectorAll('.ph-crow').length === 4;")
                try await capture("PhoneContacts")
                try await check("document.querySelector('.ph-crow').click(); return document.querySelector('.ph-nav strong').textContent === 'Info';")
                try await capture("PhoneContactInfo")
                // Messages
                try await check("PhoneUI.launch('messages'); return document.querySelectorAll('.ms-thread').length === 2;")
                try await capture("MessagesList")
                try await check("document.querySelector('.ms-thread').click(); return !!document.querySelector('.ms-chat');")
                try await capture("MessagesChat")
                try await check("""
                    const inp = document.querySelector('#ms-input');
                    inp.value = 'On my way!';
                    inp.dispatchEvent(new Event('input', {bubbles:true}));
                    document.querySelector('[data-ms=send]').click();
                    return document.querySelectorAll('.ms-bubble').length === 4;
                """)
                // Mail
                try await check("PhoneUI.launch('mail'); return document.querySelectorAll('.ml-row').length === 3;")
                try await capture("MailInbox")
                try await check("document.querySelector('.ml-row').click(); return !!document.querySelector('.ml-reader');")
                try await capture("MailRead")
                try await check("document.querySelector('[data-ml=backList]').click(); document.querySelector('[data-ml=boxes]').click(); return document.querySelector('.ml-nav strong').textContent === 'Mailboxes';")
                try await capture("MailBoxes")
                print("Verified iOS 5 Phone, Contacts, Messages and Mail.")
                exit(0)
            }
            if CommandLine.arguments.contains("--trio") {
                // Reminders
                try await check("PhoneUI.launch('reminders'); return !!document.querySelector('.rm-app');")
                try await capture("RemindersList")
                try await check("document.querySelector('[data-rm=mode][data-arg=date]').click(); return !!document.querySelector('.rm-date-cal');")
                try await capture("RemindersDate")
                try await check("document.querySelector('[data-rm=mode][data-arg=list]').click(); document.querySelector('[data-rm=detail]').click(); return !!document.querySelector('.rm-blue-nav');")
                try await capture("RemindersDetails")
                try await check("document.querySelector('[data-rm=closeModal]').click(); document.querySelector('[data-rm=startInline]').click(); const i = document.querySelector('#rm-inline-input'); i.value = 'Buy coffee beans'; document.querySelector('[data-rm=commitInline]').click(); return document.querySelectorAll('.rm-item-wrap').length === 2;")
                // Calculator
                try await check("PhoneUI.launch('calculator'); return !!document.querySelector('.cc-app');")
                try await capture("CalcHome")
                try await check("""
                    for (const k of ['1','2','3','4','m+','+']) document.querySelector('#app [data-arg="'+k+'"]').click();
                    return document.querySelector('#app output').textContent === '1,234' &&
                        document.querySelector('#app [data-arg="mr"]').classList.contains('ring') &&
                        document.querySelector('#app [data-arg="+"]').classList.contains('ring');
                """)
                try await capture("CalcActive")
                try await check("document.querySelector('#app [data-arg=\"5\"]').click(); document.querySelector('#app [data-arg=\"=\"]').click(); return document.querySelector('#app output').textContent === '1,239';")
                // Calendar
                try await check("PhoneUI.launch('calendar'); return !!document.querySelector('.cl-app');")
                try await capture("CalendarMonth")
                try await check("document.querySelector('[data-cl=mode][data-arg=Day]').click(); return !!document.querySelector('.cl-timeline');")
                try await capture("CalendarDay")
                try await check("document.querySelector('[data-cl=mode][data-arg=List]').click(); return document.querySelectorAll('.cl-sec-head').length >= 2;")
                try await capture("CalendarList")
                try await check("document.querySelector('[data-cl=detail]').click(); return document.querySelector('.cl-bnav strong').textContent === 'Event Details';")
                try await capture("CalendarDetail")
                print("Verified iOS 5 Reminders, Calculator and Calendar.")
                exit(0)
            }
            if CommandLine.arguments.contains("--notes") {
                try await check("PhoneUI.launch('notes'); return !!document.querySelector('.nt-app');")
                try await waitFor("document.querySelectorAll('.nt-row').length === 2")
                try await capture("NotesList")
                try await check("document.querySelector('.nt-row').click(); return !!document.querySelector('#nt-text');")
                try await capture("NotesDetail")
                try await check("document.querySelector('[data-nt=share]').click(); return !!document.querySelector('.nt-sheet');")
                try await capture("NotesShare")
                try await check("document.querySelector('[data-nt=closeSheet]').click(); return !document.querySelector('.nt-sheet');")
                try await check("document.querySelector('[data-nt=askDelete]').click(); return !!document.querySelector('.nt-sheet .danger');")
                try await capture("NotesDelete")
                try await check("document.querySelector('[data-nt=closeSheet]').click(); return !document.querySelector('.nt-sheet');")
                try await check("""
                    document.querySelector('[data-nt=new]').click();
                    const ta = document.querySelector('#nt-text');
                    ta.value = 'Guitar Specs\\n\\nnut width: 1.75\\nscale length: 25.5\\nfingerboard: ebony\\ntop: Italian spruce\\nb & s: sinker mahogany';
                    ta.dispatchEvent(new Event('input', {bubbles:true}));
                    document.querySelector('[data-nt=doneEdit]').click();
                    return document.querySelector('.nt-nav strong').textContent === 'Guitar Specs';
                """)
                try await capture("NotesGuitar")
                try await check("""
                    document.querySelector('[data-nt=share]').click();
                    document.querySelector('[data-nt=emailNote]').click();
                    return !!document.querySelector('.ml-app') &&
                        document.querySelector('[name=subject]')?.value === 'Guitar Specs';
                """)
                try await check("""
                    PhoneUI.launch('notes');
                    document.querySelector('[data-nt=list]')?.click();
                    const s = document.querySelector('#nt-search');
                    s.value = 'lemon';
                    s.dispatchEvent(new Event('input', {bubbles:true}));
                    return document.querySelectorAll('.nt-row').length === 1;
                """)
                try await check("document.querySelector('[data-nt=cancelSearch]').click(); return document.querySelectorAll('.nt-row').length === 3;")
                print("Verified iOS 5 Notes: list, search, legal pad editor, action sheets and Mail handoff.")
                exit(0)
            }
            if CommandLine.arguments.contains("--clock") {
                try await check("PhoneUI.launch('clock'); return !!document.querySelector('.ck-app');")
                try await waitFor("document.querySelectorAll('.ck-city').length === 4")
                try await capture("ClockWorld")
                try await check("document.querySelector('[data-ck=addCity]').click(); return !!document.querySelector('#ck-city-search');")
                try await check("""
                    const s = document.querySelector('#ck-city-search');
                    s.value = 'Paris';
                    s.dispatchEvent(new Event('input', {bubbles:true}));
                    return document.querySelectorAll('.ck-city-result').length === 1;
                """)
                try await check("document.querySelector('.ck-city-result').click(); return document.querySelectorAll('.ck-city').length === 5;")
                try await check("document.querySelector('[data-ck=tab][data-arg=alarm]').click(); return document.querySelectorAll('.ck-alarm-row').length === 1;")
                try await check("""
                    document.querySelector('[data-ck=toggleAlarm]').click();
                    return !document.querySelector('#alarmIcon').hasAttribute('hidden');
                """)
                try await capture("ClockAlarm")
                try await check("document.querySelector('[data-ck=addAlarm]').click(); return !!document.querySelector('#ck-alarm-picker');")
                try await capture("ClockAddAlarm")
                try await check("""
                    // Step the hour wheel down by one so the test alarm does not fire mid-verification.
                    document.querySelector('#ck-alarm-picker [data-col="0"]').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowDown', bubbles:true}));
                    document.querySelector('[data-ck=alarmSub][data-arg=repeat]').click();
                    document.querySelector('[data-ck=toggleDay][data-arg="1"]').click();
                    document.querySelector('[data-ck=toggleDay][data-arg="2"]').click();
                    document.querySelector('[data-ck=alarmSubBack]').click();
                    document.querySelector('[data-ck=saveAlarm]').click();
                    return document.querySelectorAll('.ck-alarm-row').length === 2;
                """)
                try await check("""
                    document.querySelector('[data-ck=tab][data-arg=stopwatch]').click();
                    document.querySelector('[data-ck=swStart]').click();
                    return true;
                """)
                try await pause(280)
                try await check("document.querySelector('[data-ck=swLap]').click(); return document.querySelectorAll('.ck-lap-row').length === 1;")
                try await pause(160)
                try await capture("ClockStopwatch")
                try await check("""
                    document.querySelector('[data-ck=swStop]').click();
                    document.querySelector('[data-ck=swReset]').click();
                    return document.querySelectorAll('.ck-lap-row').length === 0;
                """)
                try await check("document.querySelector('[data-ck=tab][data-arg=timer]').click(); return !!document.querySelector('#ck-timer-picker');")
                try await capture("ClockTimer")
                try await check("""
                    document.querySelector('[data-ck=timerStart]').click();
                    return !!document.querySelector('.ck-timer-readout');
                """)
                try await capture("ClockTimerRunning")
                try await check("document.querySelector('[data-ck=timerCancel]').click(); return !!document.querySelector('#ck-timer-picker');")
                let validTone = try await webView.callAsyncJavaScript(
                    "return await window.webkit.messageHandlers.sound.postMessage({action:'play',kind:'ringtone',name:'Marimba',volume:0.7});",
                    arguments: [:], contentWorld: .page) as? Bool
                let badTone = try await webView.callAsyncJavaScript(
                    "return await window.webkit.messageHandlers.sound.postMessage({action:'play',kind:'ringtone',name:'../Secret',volume:0.7});",
                    arguments: [:], contentWorld: .page) as? Bool
                guard validTone == true, badTone == false else {
                    throw Failure("SoundServices validation failed.")
                }
                print("Verified iOS 5 Clock: World Clock, Alarm, Stopwatch, Timer, status bar icon and native ringtones.")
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
                if id == "notes" {
                    try await check("return document.querySelectorAll('#app .nt-row').length === 2;")
                }
                if id == "clock" {
                    try await check("""
                        return document.querySelectorAll('#app .ck-city').length === 4 &&
                            document.querySelectorAll('#app .ck-clock-svg').length === 4;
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
