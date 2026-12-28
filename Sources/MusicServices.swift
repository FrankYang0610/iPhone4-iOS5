import AppKit
import AVFoundation
import Foundation
import iTunesLibrary
import WebKit

/// Reads the local Mac's Apple Music library via iTunesLibrary and plays tracks
/// natively via AVAudioPlayer (local files) or Music.app (Apple Music / DRM tracks).
@MainActor
final class MusicServices: NSObject, WKScriptMessageHandlerWithReply, AVAudioPlayerDelegate {
    typealias Reply = @MainActor @Sendable (Any?, String?) -> Void

    private var library: ITLibrary?
    private var itemsById: [String: ITLibMediaItem] = [:]
    private var artworkByKey: [String: ITLibArtwork] = [:]
    private var artworkCache: [String: String] = [:]

    private var localPlayer: AVAudioPlayer?
    private var localTrackId: String = ""
    private var localFinished = false
    private var currentVolume: Float = 0.65
    private var usingMusicApp = false
    private var pendingPlayTrackId: String = ""
    private var pendingPlayUntil: Date = .distantPast
    private static let scriptQueue = DispatchQueue(label: "com.iphone4.music.applescript", qos: .userInitiated)

    func stop() {
        localPlayer?.stop()
        localPlayer = nil
        localTrackId = ""
        localFinished = false
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor in
            if self.localPlayer === player {
                self.localFinished = true
            }
        }
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping Reply) {
        guard message.frameInfo.isMainFrame, let web = message.webView,
              web.url?.standardizedFileURL == MapServices.page.standardizedFileURL,
              let body = message.body as? [String: Any], let action = body["action"] as? String else {
            return reply(nil, "Invalid request.")
        }

        #if DEBUG
        if CommandLine.arguments.contains("--verify") {
            return reply(Self.verifyFixture(action: action, body: body), nil)
        }
        #endif

        switch action {
        case "library":
            let forceReload = (body["reload"] as? Bool) == true
            Task { @MainActor in
                let result = await self.loadLibrary(force: forceReload)
                reply(result, nil)
            }
        case "artwork":
            guard let key = body["key"] as? String else { return reply("", nil) }
            let size = min(320, max(64, (body["size"] as? Int) ?? 120))
            let cacheKey = "\(key)|\(size)"
            if let cached = artworkCache[cacheKey] { return reply(cached, nil) }
            guard let art = artworkByKey[key] else { return reply("", nil) }
            Task { @MainActor in
                let dataUrl = await Task.detached(priority: .utility) {
                    Self.encodeArtwork(art, size: size)
                }.value
                if let dataUrl {
                    self.artworkCache[cacheKey] = dataUrl
                    reply(dataUrl, nil)
                } else {
                    reply("", nil)
                }
            }
        case "play":
            guard let id = body["id"] as? String, Self.isHexId(id) else {
                return reply(["ok": false, "error": "Invalid track."], nil)
            }
            if let vol = body["volume"] as? Double {
                currentVolume = Float(max(0, min(1, vol)))
            }
            Task { @MainActor in
                let res = await self.playTrack(id: id)
                reply(res, nil)
            }
        case "toggle":
            let fallbackId = body["id"] as? String
            Task { @MainActor in
                reply(await self.togglePlayback(fallbackId: fallbackId), nil)
            }
        case "pause":
            Task { @MainActor in
                reply(await self.setPaused(true), nil)
            }
        case "seek":
            let pos = max(0, (body["position"] as? Double) ?? 0)
            Task { @MainActor in
                reply(await self.seek(to: pos), nil)
            }
        case "lyrics":
            guard let id = body["id"] as? String, Self.isHexId(id) else { return reply("", nil) }
            Task { @MainActor in
                reply(await self.fetchLyrics(id: id), nil)
            }
        case "rate":
            guard let id = body["id"] as? String, Self.isHexId(id) else { return reply(false, nil) }
            let rating = max(0, min(100, (body["rating"] as? Int) ?? 0))
            Task { @MainActor in
                reply(await self.setRating(id: id, rating: rating), nil)
            }
        case "airplay":
            Task { @MainActor in
                reply(await self.fetchAirPlayDevices(), nil)
            }
        case "selectAirplay":
            let name = (body["name"] as? String) ?? ""
            Task { @MainActor in
                reply(await self.selectAirPlayDevice(name: name), nil)
            }
        case "volume":
            let vol = Float(max(0, min(1, (body["volume"] as? Double) ?? 0.65)))
            currentVolume = vol
            localPlayer?.volume = vol
            if usingMusicApp && Self.isMusicAppRunning() {
                let pct = Int((vol * 100).rounded())
                Task { _ = await Self.runAppleScriptAsync("tell application \"Music\" to set sound volume to \(pct)") }
            }
            return reply(true, nil)
        case "next", "prev":
            if usingMusicApp && Self.isMusicAppRunning() {
                let cmd = action == "next" ? "next track" : "previous track"
                Task { @MainActor in
                    _ = await Self.runAppleScriptAsync("tell application \"Music\" to \(cmd)")
                    reply(await self.currentState(), nil)
                }
                return
            }
            return reply(false, nil)
        case "state":
            Task { @MainActor in
                reply(await self.currentState(), nil)
            }
        default:
            return reply(nil, "Unknown music action.")
        }
    }

    // MARK: - Library Loading (iTunesLibrary)

    private func loadLibrary(force: Bool) async -> [String: Any] {
        if force || library == nil {
            artworkCache.removeAll()
            let loaded: Result<ITLibrary, Error> = await Task.detached(priority: .userInitiated) {
                Result { try ITLibrary(apiVersion: "1.1") }
            }.value
            switch loaded {
            case .success(let lib):
                library = lib
            case .failure(let err):
                let nsErr = err as NSError
                let message = (nsErr.domain == NSCocoaErrorDomain && nsErr.code == 4097)
                    ? "Allow “Media & Apple Music” access in System Settings › Privacy & Security, then tap Refresh Library."
                    : err.localizedDescription
                return [
                    "tracks": [],
                    "playlists": [],
                    "error": message
                ]
            }
        }
        guard let lib = library else {
            return ["tracks": [], "playlists": [], "error": "Unable to open Apple Music library."]
        }

        itemsById.removeAll()
        artworkByKey.removeAll()

        var tracks: [[String: Any]] = []
        let mediaItems = lib.allMediaItems.filter {
            $0.mediaKind == .kindSong || $0.mediaKind == .kindPodcast || $0.mediaKind == .kindAudiobook
        }
        tracks.reserveCapacity(mediaItems.count)

        for item in mediaItems {
            let pid = String(format: "%016llX", item.persistentID.uint64Value)
            itemsById[pid] = item
            let title = item.title.isEmpty ? "Untitled" : item.title
            let artist = item.artist?.name?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let album = item.album.title?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let albumArtist = item.album.albumArtist?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let genre = item.genre.trimmingCharacters(in: .whitespacesAndNewlines)
            let composer = item.composer.trimmingCharacters(in: .whitespacesAndNewlines)
            let albumKey = "\(album.isEmpty ? title : album)||\(albumArtist.isEmpty ? artist : albumArtist)"
            if item.hasArtworkAvailable, artworkByKey[albumKey] == nil, let art = item.artwork {
                artworkByKey[albumKey] = art
            }
            let kind: String = switch item.mediaKind {
            case .kindPodcast: "podcast"
            case .kindAudiobook: "audiobook"
            default: "song"
            }
            tracks.append([
                "id": pid,
                "title": title,
                "artist": artist.isEmpty ? "Unknown Artist" : artist,
                "album": album.isEmpty ? "Unknown Album" : album,
                "albumArtist": albumArtist.isEmpty ? (artist.isEmpty ? "Unknown Artist" : artist) : albumArtist,
                "genre": genre.isEmpty ? "Music" : genre,
                "composer": composer,
                "year": item.year,
                "trackNumber": item.trackNumber,
                "discNumber": item.album.discNumber,
                "compilation": item.album.isCompilation,
                "playCount": item.playCount,
                "duration": Double(item.totalTime) / 1000.0,
                "rating": item.rating,
                "kind": kind,
                "albumKey": albumKey,
                "hasArtwork": artworkByKey[albumKey] != nil,
                "local": item.location != nil && !item.isDRMProtected
            ])
        }

        var playlists: [[String: Any]] = []
        for pl in lib.allPlaylists {
            guard !pl.isMaster, pl.kind == .regular || pl.kind == .smart else { continue }
            // Skip internal non-music system categories
            let skipKinds: Set<ITLibDistinguishedPlaylistKind> = [
                .kindMovies, .kindTVShows, .kindPodcasts, .kindAudiobooks,
                .kindMusicVideos, .kindBooks, .kindVoiceMemos, .kindMusic
            ]
            if skipKinds.contains(pl.distinguishedKind) { continue }
            let ids = pl.items.compactMap { item -> String? in
                guard item.mediaKind == .kindSong else { return nil }
                let pid = String(format: "%016llX", item.persistentID.uint64Value)
                return itemsById[pid] != nil ? pid : nil
            }
            if ids.isEmpty { continue }
            playlists.append([
                "id": String(format: "%016llX", pl.persistentID.uint64Value),
                "name": pl.name,
                "trackIds": ids
            ])
        }

        return [
            "tracks": tracks,
            "playlists": playlists,
            "count": tracks.count
        ]
    }

    // MARK: - Playback (Local AVAudioPlayer + Apple Music.app)

    private func playTrack(id: String) async -> [String: Any] {
        localPlayer?.stop()
        localPlayer = nil
        localTrackId = ""
        localFinished = false

        if let item = itemsById[id], let url = item.location,
           !item.isDRMProtected, FileManager.default.isReadableFile(atPath: url.path) {
            do {
                let player = try AVAudioPlayer(contentsOf: url)
                player.delegate = self
                player.volume = currentVolume
                player.prepareToPlay()
                if player.play() {
                    localPlayer = player
                    localTrackId = id
                    usingMusicApp = false
                    if Self.isMusicAppRunning() {
                        Task { _ = await Self.runAppleScriptAsync("tell application \"Music\" to pause") }
                    }
                    return [
                        "ok": true, "backend": "local", "playing": true,
                        "trackId": id, "position": 0.0, "duration": player.duration
                    ]
                }
            } catch {
                // Fall through to Apple Music app for FairPlay / cloud / unsupported local codecs.
            }
        }

        // Play via macOS Apple Music (supports Apple Music subscription & cloud library tracks).
        usingMusicApp = true
        pendingPlayTrackId = id
        pendingPlayUntil = Date().addingTimeInterval(2.5)
        let pct = Int((currentVolume * 100).rounded())
        let item = itemsById[id]
        let escapedTitle = Self.escapeAppleScript(item?.title ?? "")
        let escapedArtist = Self.escapeAppleScript(item?.artist?.name ?? "")
        let script = """
        tell application "Music"
            set sound volume to \(pct)
            try
                set t to (first track of library playlist 1 whose persistent ID is "\(id)")
                play t
                return "OK"
            on error
                try
                    set t to (first track of library playlist 1 whose name is "\(escapedTitle)" and artist is "\(escapedArtist)")
                    play t
                    return "OK"
                on error errMsg
                    return "ERR:" & errMsg
                end try
            end try
        end tell
        """
        let out = await Self.runAppleScriptAsync(script)
        if out == "OK" {
            // Give Apple Music a brief moment to start streaming cloud tracks
            for _ in 0..<5 {
                let state = await currentState()
                if (state["playing"] as? Bool) == true {
                    var res = state
                    res["ok"] = true
                    return res
                }
                try? await Task.sleep(nanoseconds: 140_000_000)
            }
            var res = await currentState()
            res["ok"] = true
            res["playing"] = true
            res["trackId"] = id
            if (res["duration"] as? Double ?? 0) <= 0, let item {
                res["duration"] = Double(item.totalTime) / 1000.0
            }
            return res
        }
        pendingPlayUntil = .distantPast
        return [
            "ok": false,
            "backend": "musicApp",
            "error": out.hasPrefix("ERR:") ? String(out.dropFirst(4)) : "Allow iPhone 4 to control Apple Music in System Settings → Privacy & Security → Automation."
        ]
    }

    private func togglePlayback(fallbackId: String? = nil) async -> [String: Any] {
        if let player = localPlayer {
            if player.isPlaying {
                player.pause()
            } else {
                localFinished = false
                player.play()
            }
            return await currentState()
        }
        if Self.isMusicAppRunning() {
            usingMusicApp = true
            let before = await currentState()
            if (before["trackId"] as? String ?? "").isEmpty, let id = fallbackId, Self.isHexId(id) {
                return await playTrack(id: id)
            }
            let wasPlaying = (before["playing"] as? Bool) == true
            let cmd = wasPlaying ? "pause" : "play"
            if !wasPlaying {
                pendingPlayTrackId = (before["trackId"] as? String) ?? fallbackId ?? ""
                pendingPlayUntil = Date().addingTimeInterval(2.0)
            } else {
                pendingPlayUntil = .distantPast
            }
            _ = await Self.runAppleScriptAsync("tell application \"Music\" to \(cmd)")
            var after = await currentState()
            if !wasPlaying { after["playing"] = true }
            return after
        }
        if let id = fallbackId, Self.isHexId(id) {
            return await playTrack(id: id)
        }
        return ["playing": false, "trackId": "", "position": 0.0, "duration": 0.0]
    }

    private func fetchLyrics(id: String) async -> String {
        guard Self.isMusicAppRunning() else { return "" }
        let script = """
        tell application "Music"
            try
                set t to (first track of library playlist 1 whose persistent ID is "\(id)")
                return lyrics of t
            on error
                try
                    return lyrics of current track
                on error
                    return ""
                end try
            end try
        end tell
        """
        return await Self.runAppleScriptAsync(script)
    }

    private func setRating(id: String, rating: Int) async -> Bool {
        guard Self.isMusicAppRunning() else { return false }
        let script = """
        tell application "Music"
            try
                set t to (first track of library playlist 1 whose persistent ID is "\(id)")
                set rating of t to \(rating)
                return "OK"
            on error
                return "ERR"
            end try
        end tell
        """
        return await Self.runAppleScriptAsync(script) == "OK"
    }

    private func fetchAirPlayDevices() async -> [[String: Any]] {
        guard Self.isMusicAppRunning() else {
            return [["name": "iPhone", "selected": true]]
        }
        let script = """
        tell application "Music"
            try
                set outList to ""
                repeat with dev in AirPlay devices
                    set nm to name of dev
                    set sel to (selected of dev as string)
                    set outList to outList & nm & tab & sel & linefeed
                end repeat
                return outList
            on error
                return ""
            end try
        end tell
        """
        let raw = await Self.runAppleScriptAsync(script)
        let rows: [[String: Any]] = raw
            .split(separator: "\n")
            .compactMap { line in
                let parts = line.split(separator: "\t", omittingEmptySubsequences: false)
                guard parts.count >= 2 else { return nil }
                return ["name": String(parts[0]), "selected": parts[1] == "true"]
            }
        return rows.isEmpty ? [["name": "iPhone", "selected": true]] : rows
    }

    private func selectAirPlayDevice(name: String) async -> Bool {
        guard Self.isMusicAppRunning(), !name.isEmpty else { return false }
        let esc = Self.escapeAppleScript(name)
        let script = """
        tell application "Music"
            try
                set selected of (first AirPlay device whose name is "\(esc)") to true
                return "OK"
            on error
                return "ERR"
            end try
        end tell
        """
        return await Self.runAppleScriptAsync(script) == "OK"
    }

    private func setPaused(_ pause: Bool) async -> [String: Any] {
        if pause { pendingPlayUntil = .distantPast }
        if let player = localPlayer {
            if pause { player.pause() } else { player.play() }
            return await currentState()
        }
        if Self.isMusicAppRunning() {
            usingMusicApp = true
            let cmd = pause ? "pause" : "play"
            _ = await Self.runAppleScriptAsync("tell application \"Music\" to \(cmd)")
            var st = await currentState()
            if pause { st["playing"] = false }
            return st
        }
        return ["backend": "none", "playing": false, "trackId": "", "position": 0.0, "duration": 0.0]
    }

    private func seek(to position: Double) async -> [String: Any] {
        if let player = localPlayer {
            player.currentTime = max(0, min(player.duration, position))
            return await currentState()
        }
        if Self.isMusicAppRunning() {
            let sec = String(format: "%.2f", position)
            _ = await Self.runAppleScriptAsync("tell application \"Music\" to set player position to \(sec)")
            return await currentState()
        }
        return await currentState()
    }

    private func currentState() async -> [String: Any] {
        if let player = localPlayer {
            let finished = localFinished
            if finished { localFinished = false }
            return [
                "backend": "local",
                "playing": player.isPlaying,
                "finished": finished,
                "trackId": localTrackId,
                "position": player.currentTime,
                "duration": player.duration
            ]
        }
        guard Self.isMusicAppRunning() else {
            return ["backend": "none", "playing": false, "trackId": "", "position": 0.0, "duration": 0.0]
        }
        let script = """
        tell application "Music"
            set ps to (player state as string)
            if ps is "stopped" then return "STOPPED"
            try
                set tr to current track
                set pid to persistent ID of tr
                set pos to player position
                set dur to duration of tr
                set nm to name of tr
                set ar to artist of tr
                set al to album of tr
                return ps & tab & pid & tab & pos & tab & dur & tab & nm & tab & ar & tab & al
            on error
                return "STOPPED"
            end try
        end tell
        """
        let raw = await Self.runAppleScriptAsync(script)
        if raw.isEmpty || raw == "STOPPED" {
            return ["backend": "musicApp", "playing": false, "trackId": "", "position": 0.0, "duration": 0.0]
        }
        let parts = raw.components(separatedBy: "\t")
        guard parts.count >= 7 else {
            return ["backend": "musicApp", "playing": false, "trackId": "", "position": 0.0, "duration": 0.0]
        }
        usingMusicApp = true
        let isPlaying = parts[0] == "playing"
        let reportedId = parts[1]
        let inGrace = !isPlaying && Date() < pendingPlayUntil && (reportedId == pendingPlayTrackId || reportedId.isEmpty)
        if isPlaying { pendingPlayUntil = .distantPast }
        return [
            "backend": "musicApp",
            "playing": isPlaying || inGrace,
            "trackId": reportedId.isEmpty ? pendingPlayTrackId : reportedId,
            "position": Double(parts[2]) ?? 0,
            "duration": Double(parts[3]) ?? 0,
            "title": parts[4],
            "artist": parts[5],
            "album": parts[6]
        ]
    }

    // MARK: - Helpers

    private static func isHexId(_ id: String) -> Bool {
        id.count == 16 && id.allSatisfy { $0.isHexDigit }
    }

    private static func escapeAppleScript(_ s: String) -> String {
        s.replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "\"", with: "\\\"")
            .replacingOccurrences(of: "\n", with: " ")
            .replacingOccurrences(of: "\r", with: " ")
    }

    private static func isMusicAppRunning() -> Bool {
        !NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.Music").isEmpty
    }

    private nonisolated static func runAppleScript(_ source: String) -> String {
        var error: NSDictionary?
        guard let script = NSAppleScript(source: source) else { return "" }
        let descriptor = script.executeAndReturnError(&error)
        return descriptor.stringValue ?? ""
    }

    private static func runAppleScriptAsync(_ source: String) async -> String {
        await withCheckedContinuation { cont in
            scriptQueue.async {
                cont.resume(returning: Self.runAppleScript(source))
            }
        }
    }

    private nonisolated static func encodeArtwork(_ artwork: ITLibArtwork, size: Int) -> String? {
        guard let image = artwork.image else { return nil }
        let target = NSSize(width: size, height: size)
        guard let rep = NSBitmapImageRep(
            bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size,
            bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
            colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0
        ) else { return nil }
        rep.size = target
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
        NSGraphicsContext.current?.imageInterpolation = .high
        image.draw(in: NSRect(origin: .zero, size: target), from: .zero, operation: .copy, fraction: 1)
        NSGraphicsContext.restoreGraphicsState()
        guard let jpeg = rep.representation(using: .jpeg, properties: [.compressionFactor: 0.82]) else { return nil }
        return "data:image/jpeg;base64," + jpeg.base64EncodedString()
    }

    #if DEBUG
    private static var verifyPlaying = false

    /// Clean synthetic fixture used exclusively during --verify tests so personal music data is never accessed.
    private static func verifyFixture(action: String, body: [String: Any]) -> Any {
        let tracks: [[String: Any]] = [
            ["id": "0000000000000001", "title": "Silver Lake", "artist": "Bay Ensemble", "album": "Pacific Morning", "albumArtist": "Bay Ensemble", "genre": "Instrumental", "composer": "L. Chen", "year": 2011, "trackNumber": 1, "discNumber": 1, "compilation": false, "playCount": 12, "duration": 214.0, "rating": 80, "kind": "song", "albumKey": "Pacific Morning||Bay Ensemble", "hasArtwork": false, "local": true],
            ["id": "0000000000000002", "title": "Evening Ferry", "artist": "Bay Ensemble", "album": "Pacific Morning", "albumArtist": "Bay Ensemble", "genre": "Instrumental", "composer": "L. Chen", "year": 2011, "trackNumber": 2, "discNumber": 1, "compilation": false, "playCount": 7, "duration": 188.0, "rating": 60, "kind": "song", "albumKey": "Pacific Morning||Bay Ensemble", "hasArtwork": false, "local": true],
            ["id": "0000000000000003", "title": "Harbor Lights", "artist": "Coastal Trio", "album": "Pier Sessions", "albumArtist": "Coastal Trio", "genre": "Jazz", "composer": "M. Reyes", "year": 2010, "trackNumber": 1, "discNumber": 1, "compilation": false, "playCount": 9, "duration": 246.0, "rating": 60, "kind": "song", "albumKey": "Pier Sessions||Coastal Trio", "hasArtwork": false, "local": true],
            ["id": "0000000000000004", "title": "Morning Dew", "artist": "Studio Quartet", "album": "Glass Reflections", "albumArtist": "Studio Quartet", "genre": "Ambient", "composer": "A. Sato", "year": 2012, "trackNumber": 1, "discNumber": 1, "compilation": false, "playCount": 4, "duration": 195.0, "rating": 80, "kind": "song", "albumKey": "Glass Reflections||Studio Quartet", "hasArtwork": false, "local": true]
        ]
        switch action {
        case "library":
            return [
                "tracks": tracks,
                "playlists": [["id": "1000000000000001", "name": "Favorites", "trackIds": ["0000000000000001", "0000000000000003"]]],
                "count": tracks.count
            ]
        case "artwork":
            return ""
        case "lyrics":
            return "Golden light across the bay\nQuiet ripples fade away\nDrifting slowly toward the pier\nEvening shadows drawing near"
        case "airplay":
            return [["name": "iPhone", "selected": true], ["name": "Living Room Apple TV", "selected": false]]
        case "rate", "selectAirplay":
            return true
        case "play":
            verifyPlaying = true
            return ["ok": true, "backend": "local", "playing": true, "trackId": (body["id"] as? String) ?? "0000000000000001", "position": 35.0, "duration": 214.0]
        case "toggle":
            verifyPlaying.toggle()
            return ["backend": "local", "playing": verifyPlaying, "trackId": "0000000000000001", "position": 35.0, "duration": 214.0]
        case "pause":
            verifyPlaying = false
            return ["backend": "local", "playing": false, "trackId": "0000000000000001", "position": 35.0, "duration": 214.0]
        case "state":
            return ["backend": "local", "playing": verifyPlaying, "trackId": "0000000000000001", "position": 35.0, "duration": 214.0]
        default:
            return true
        }
    }
    #endif
}
