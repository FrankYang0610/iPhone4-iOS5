import AppKit
import CoreLocation
import WebKit

/// Native services for the bundled Maps application. No coordinates are saved.
@MainActor
final class MapServices: NSObject, WKScriptMessageHandlerWithReply {
    typealias Reply = (Any?, String?) -> Void
    #if DEBUG
    private var testRequest = 0
    #endif
    private let provider = LocationProvider()
    private var pending: Reply?
    private var searchTask: Task<Void, Never>?
    private let session = URLSession(configuration: .ephemeral)
    static var page: URL {
        Bundle.main.resourceURL!.appendingPathComponent("Web/index.html")
    }

    func cancel() {
        provider.cancel()
        pending?(["error": "cancelled"], nil)
        pending = nil
        searchTask?.cancel()
        searchTask = nil
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping Reply) {
        guard message.frameInfo.isMainFrame, let web = message.webView,
              web.url?.standardizedFileURL == Self.page.standardizedFileURL,
              let body = message.body as? [String: String], let action = body["action"] else {
            return reply(nil, "Invalid request.")
        }
        switch action {
        case "close":
            cancel()
            reply(true, nil)
        case "locate":
            cancel()
            #if DEBUG
            if CommandLine.arguments.contains("--verify") {
                testRequest += 1
                if testRequest == 1 { return reply(["error": "denied"], nil) }
                return reply(["latitude": 22.2937, "longitude": 114.1689, "accuracy": 80.0],nil)
            }
            #endif
            guard let window = web.window, window.isVisible, !window.isMiniaturized else {
                return reply(["error": "unavailable"], nil)
            }
            pending = reply
            provider.request { [weak self] result in
                guard let self, let callback = self.pending else { return }
                self.pending = nil
                switch result {
                case .success(let fix):
                    callback(["longitude": fix.coordinate.longitude, "latitude": fix.coordinate.latitude,
                              "accuracy": fix.horizontalAccuracy], nil)
                case .failure(let error):
                    callback(["error": String(describing: error)], nil)
                }
            }
        case "search":
            let query = body["query"]?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            guard (1...240).contains(query.count) else { return reply(nil, "Invalid query.") }
            cancel()
            searchTask = Task {
                do {
                    // Only submitted text is sent to the geocoder, never the Mac's location.
                    var components = URLComponents(string: "https://photon.komoot.io/api/")!
                    components.queryItems = [URLQueryItem(name:"q", value:query),
                                             URLQueryItem(name:"limit", value:"8")]
                    guard let url = components.url else { return reply(nil,"Invalid query.") }
                    var request = URLRequest(url:url, timeoutInterval:14)
                    request.setValue("iPhone4-iOS5/0.3 (+https://github.com/FrankYang0610/iPhone4-iOS5)",
                                     forHTTPHeaderField:"User-Agent")
                    let (data, response) = try await session.data(for:request)
                    try Task.checkCancellation()
                    guard let http = response as? HTTPURLResponse, http.statusCode == 200,
                          data.count < 512_000, let result = try JSONSerialization.jsonObject(with:data) as? [String:Any],
                          let features = result["features"] as? [[String:Any]] else {
                        return reply(nil,"Search unavailable.")
                    }
                    reply(features, nil)
                } catch { reply(nil, Task.isCancelled ? "Cancelled." : "Search unavailable.") }
            }
        default:
            reply(nil, "Unknown map action.")
        }
    }
}
