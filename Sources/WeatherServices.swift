import CoreLocation
import Foundation
import WebKit

/// The bundled Weather view can submit place names and request a forecast for one point.
@MainActor
final class WeatherServices: NSObject, WKScriptMessageHandlerWithReply {
    typealias Reply = @MainActor @Sendable (Any?, String?) -> Void

    private static let current = [
        "temperature_2m", "weather_code", "is_day", "relative_humidity_2m",
        "apparent_temperature", "wind_speed_10m", "wind_direction_10m", "surface_pressure"
    ]
    private static let hourly = ["temperature_2m", "weather_code", "is_day", "precipitation_probability"]
    private static let daily = ["weather_code", "temperature_2m_max", "temperature_2m_min", "sunrise", "sunset"]

    private let session: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 14
        configuration.timeoutIntervalForResource = 20
        configuration.urlCache = nil
        configuration.urlCredentialStorage = nil
        configuration.httpCookieStorage = nil
        configuration.httpShouldSetCookies = false
        configuration.httpAdditionalHeaders = [
            "Accept": "application/json",
            "User-Agent": "iPhone4-iOS5 (+https://github.com/FrankYang0610/iPhone4-iOS5)"
        ]
        return URLSession(configuration: configuration)
    }()

    // Multiple cities can refresh concurrently. Only a new search replaces the previous one.
    private var requests: [UUID: Task<Void, Never>] = [:]
    private var searchID: UUID?
    private let geocoder = CLGeocoder()
    #if DEBUG
    var failNextForecast = false
    #endif

    func cancel() {
        geocoder.cancelGeocode()
        for task in requests.values { task.cancel() }
        requests.removeAll()
        searchID = nil
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping Reply) {
        guard message.frameInfo.isMainFrame, let web = message.webView,
              web.url?.standardizedFileURL == MapServices.page.standardizedFileURL,
              let body = message.body as? [String: Any], let action = body["action"] as? String else {
            return reply(nil, "Invalid request.")
        }

        let id = UUID()
        var endpoint: URLComponents
        switch action {
        case "close":
            cancel()
            return reply(true, nil)
        case "locality":
            guard let (lat, lon) = Self.coordinates(in: body) else { return reply("", nil) }
            #if DEBUG
            if CommandLine.arguments.contains("--verify") { return reply("Hong Kong", nil) }
            #endif
            geocoder.cancelGeocode()
            let point = CLLocation(latitude: (lat * 100).rounded() / 100, longitude: (lon * 100).rounded() / 100)
            geocoder.reverseGeocodeLocation(point) { marks, _ in
                let place = marks?.first
                let name = place?.locality ?? place?.subLocality ?? place?.administrativeArea ?? ""
                Task { @MainActor in reply(name, nil) }
            }
            return
        case "search":
            if let searchID { requests[searchID]?.cancel() }
            guard let query = (body["query"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
                  query.count <= 240, query.utf8.count <= 1024 else {
                return reply(nil, "Invalid query.")
            }
            guard query.count >= 2 else { return reply([], nil) }
            endpoint = URLComponents(string: "https://geocoding-api.open-meteo.com/v1/search")!
            endpoint.queryItems = [
                URLQueryItem(name: "name", value: query),
                URLQueryItem(name: "count", value: "10"),
                URLQueryItem(name: "language", value: "en"),
                URLQueryItem(name: "format", value: "json")
            ]
            searchID = id
        case "forecast":
            #if DEBUG
            if failNextForecast {
                failNextForecast = false
                return reply(nil, "Forecast unavailable.")
            }
            #endif
            guard let (latitude, longitude) = Self.coordinates(in: body) else {
                return reply(nil, "Invalid coordinates.")
            }
            endpoint = URLComponents(string: "https://api.open-meteo.com/v1/forecast")!
            endpoint.queryItems = [
                URLQueryItem(name: "latitude", value: Self.rounded(latitude)),
                URLQueryItem(name: "longitude", value: Self.rounded(longitude)),
                URLQueryItem(name: "timezone", value: "auto"),
                URLQueryItem(name: "forecast_days", value: "6"),
                URLQueryItem(name: "temperature_unit", value: "celsius"),
                URLQueryItem(name: "current", value: Self.current.joined(separator: ",")),
                URLQueryItem(name: "hourly", value: Self.hourly.joined(separator: ",")),
                URLQueryItem(name: "daily", value: Self.daily.joined(separator: ","))
            ]
        default:
            return reply(nil, "Unknown weather action.")
        }

        guard let url = endpoint.url else { return reply(nil, "Invalid request.") }
        requests[id] = Task { [weak self, session] in
            defer {
                self?.requests[id] = nil
                if self?.searchID == id { self?.searchID = nil }
            }
            do {
                try Task.checkCancellation()
                let (data, response) = try await session.data(for: URLRequest(url: url), delegate: FixedEndpoint())
                try Task.checkCancellation()
                guard let http = response as? HTTPURLResponse, http.statusCode == 200, data.count < 512_000,
                      let json = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                      json["error"] as? Bool != true else { throw URLError(.badServerResponse) }
                if action == "search" {
                    // Open-Meteo omits the results key when no places match.
                    let results = json["results"] as? [[String: Any]] ?? []
                    reply(results.filter { $0["name"] is String && Self.coordinates(in: $0) != nil }, nil)
                } else {
                    guard let current = json["current"] as? [String: Any],
                          current["temperature_2m"] is NSNumber, current["time"] is String,
                          Self.hasSeries(json["daily"], fields: Self.daily, count: 6),
                          Self.hasSeries(json["hourly"], fields: Self.hourly, count: 144) else {
                        throw URLError(.cannotParseResponse)
                    }
                    reply(json, nil)
                }
            } catch {
                let failure = action == "search" ? "Search unavailable." : "Forecast unavailable."
                reply(nil, Task.isCancelled ? "Cancelled." : failure)
            }
        }
    }

    private static func coordinates(in body: [String: Any]) -> (Double, Double)? {
        guard let lat = body["latitude"] as? NSNumber, let lon = body["longitude"] as? NSNumber,
              CFGetTypeID(lat) != CFBooleanGetTypeID(), CFGetTypeID(lon) != CFBooleanGetTypeID(),
              (-90...90).contains(lat.doubleValue), (-180...180).contains(lon.doubleValue) else { return nil }
        return (lat.doubleValue, lon.doubleValue)
    }

    private static func rounded(_ degrees: Double) -> String {
        // A weather grid does not need the full precision of a device location.
        String((degrees * 100).rounded() / 100)
    }

    private static func hasSeries(_ value: Any?, fields: [String], count: Int) -> Bool {
        guard let series = value as? [String: Any] else { return false }
        return (["time"] + fields).allSatisfy { (series[$0] as? [Any])?.count == count }
    }
}

/// Do not forward coordinates or search terms if the provider redirects a request.
private final class FixedEndpoint: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
