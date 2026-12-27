import AVFoundation
import Foundation
import WebKit

/// Plays authentic classic iOS ringtones, alert tones and system sounds already
/// bundled with macOS, falling back cleanly if a file is unavailable.
@MainActor
final class SoundServices: NSObject, WKScriptMessageHandlerWithReply {
    typealias Reply = @MainActor @Sendable (Any?, String?) -> Void

    private static let ringtonesDir = URL(fileURLWithPath: "/System/Library/PrivateFrameworks/ToneLibrary.framework/Versions/A/Resources/Ringtones", isDirectory: true)
    private static let classicAlertsDir = URL(fileURLWithPath: "/System/Library/PrivateFrameworks/ToneLibrary.framework/Versions/A/Resources/AlertTones/Classic", isDirectory: true)
    private static let alertRootDir = URL(fileURLWithPath: "/System/Library/PrivateFrameworks/ToneLibrary.framework/Versions/A/Resources/AlertTones", isDirectory: true)
    private static let systemSoundsDir = URL(fileURLWithPath: "/System/Library/Components/CoreAudio.component/Contents/SharedSupport/SystemSounds", isDirectory: true)

    private static let ringtones: Set<String> = [
        "Alarm", "Ascending", "Bark", "Bell Tower", "Blues", "Boing",
        "Crickets", "Digital", "Doorbell", "Duck", "Harp", "Marimba",
        "Motorcycle", "Old Car Horn", "Old Phone", "Piano Riff", "Pinball",
        "Robot", "Sci-Fi", "Sonar", "Strum", "Timba", "Time Passing",
        "Trill", "Xylophone"
    ]

    private static let alerts: Set<String> = [
        "Alert", "Anticipate", "Bell", "Bloom", "Calypso", "Chime",
        "Choo Choo", "Descent", "Ding", "Electronic", "Fanfare", "Glass",
        "Horn", "Ladder", "Minuet", "News Flash", "Noir", "Sherwood Forest",
        "Spell", "Suspense", "Swish", "Swoosh", "Telegraph", "Tiptoes",
        "Tri-Tone", "Tweet", "Typewriters", "Update"
    ]

    private static let systemEffects: [String: URL] = [
        "shutter": systemSoundsDir.appendingPathComponent("system/Shutter.aif"),
        "sentMessage": systemSoundsDir.appendingPathComponent("system/SentMessage.caf"),
        "receivedMessage": alertRootDir.appendingPathComponent("ReceivedMessage.caf"),
        "beginRecord": systemSoundsDir.appendingPathComponent("system/begin_record.caf"),
        "endRecord": systemSoundsDir.appendingPathComponent("system/end_record.caf"),
        "ringback": systemSoundsDir.appendingPathComponent("telephony/ringback_tone_ansi.caf"),
        "endCall": systemSoundsDir.appendingPathComponent("telephony/end_call_tone_cept.caf"),
        "dtmf-0": systemSoundsDir.appendingPathComponent("telephony/dtmf-0.caf"),
        "dtmf-1": systemSoundsDir.appendingPathComponent("telephony/dtmf-1.caf"),
        "dtmf-2": systemSoundsDir.appendingPathComponent("telephony/dtmf-2.caf"),
        "dtmf-3": systemSoundsDir.appendingPathComponent("telephony/dtmf-3.caf"),
        "dtmf-4": systemSoundsDir.appendingPathComponent("telephony/dtmf-4.caf"),
        "dtmf-5": systemSoundsDir.appendingPathComponent("telephony/dtmf-5.caf"),
        "dtmf-6": systemSoundsDir.appendingPathComponent("telephony/dtmf-6.caf"),
        "dtmf-7": systemSoundsDir.appendingPathComponent("telephony/dtmf-7.caf"),
        "dtmf-8": systemSoundsDir.appendingPathComponent("telephony/dtmf-8.caf"),
        "dtmf-9": systemSoundsDir.appendingPathComponent("telephony/dtmf-9.caf"),
        "dtmf-star": systemSoundsDir.appendingPathComponent("telephony/dtmf-star.caf"),
        "dtmf-pound": systemSoundsDir.appendingPathComponent("telephony/dtmf-pound.caf")
    ]

    private var player: AVAudioPlayer?
    private var effectPlayer: AVAudioPlayer?

    func stop() {
        player?.stop()
        player = nil
        effectPlayer?.stop()
        effectPlayer = nil
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping Reply) {
        guard message.frameInfo.isMainFrame, let web = message.webView,
              web.url?.standardizedFileURL == MapServices.page.standardizedFileURL,
              let body = message.body as? [String: Any], let action = body["action"] as? String else {
            return reply(false, nil)
        }

        switch action {
        case "stop":
            player?.stop()
            player = nil
            return reply(true, nil)
        case "play":
            guard let kind = body["kind"] as? String, let name = body["name"] as? String,
                  let url = Self.resolve(kind: kind, name: name),
                  FileManager.default.isReadableFile(atPath: url.path) else {
                return reply(false, nil)
            }
            let volume = Float(max(0, min(1, (body["volume"] as? Double) ?? 0.65)))
            if volume <= 0.001 { return reply(true, nil) }
            #if DEBUG
            if CommandLine.arguments.contains("--verify") { return reply(true, nil) }
            #endif
            let loop = (body["loop"] as? Bool) == true
            do {
                let next = try AVAudioPlayer(contentsOf: url)
                next.volume = volume
                next.numberOfLoops = loop ? -1 : 0
                next.prepareToPlay()
                if kind == "system" {
                    effectPlayer?.stop()
                    effectPlayer = next
                } else {
                    player?.stop()
                    player = next
                }
                return reply(next.play(), nil)
            } catch {
                return reply(false, nil)
            }
        default:
            return reply(false, nil)
        }
    }

    private static func resolve(kind: String, name: String) -> URL? {
        switch kind {
        case "ringtone":
            guard ringtones.contains(name) else { return nil }
            return ringtonesDir.appendingPathComponent(name + ".m4r")
        case "alert":
            guard alerts.contains(name) else { return nil }
            return classicAlertsDir.appendingPathComponent(name + ".m4r")
        case "system":
            return systemEffects[name]
        default:
            return nil
        }
    }
}
