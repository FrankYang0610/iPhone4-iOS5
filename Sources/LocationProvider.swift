import CoreLocation

/// A single foreground request. The caller owns the provider while Maps is visible.
@MainActor
final class LocationProvider: NSObject, @preconcurrency CLLocationManagerDelegate {
    enum Failure: Error {
        case denied, restricted, unavailable, timedOut
    }

    private var manager: CLLocationManager?
    private var completion: ((Result<CLLocation, Failure>) -> Void)?
    private var timeout: Task<Void, Never>?
    private var attempts = 0

    func request(_ completion: @escaping (Result<CLLocation, Failure>) -> Void) {
        cancel()
        // Each request gets a new identity to reject callbacks queued before cancel().
        let manager = CLLocationManager()
        self.manager = manager
        self.completion = completion
        timeout = Task { [weak self] in
            do { try await Task.sleep(for: .seconds(18)) }
            catch { return }
            guard !Task.isCancelled else { return }
            self?.finish(.failure(.timedOut))
        }

        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
        manager.allowsBackgroundLocationUpdates = false
        manager.delegate = self
        if manager.authorizationStatus == .notDetermined {
            manager.requestWhenInUseAuthorization()
        } else {
            locationManagerDidChangeAuthorization(manager)
        }
    }

    func cancel() {
        timeout?.cancel()
        timeout = nil
        completion = nil
        attempts = 0
        manager?.delegate = nil
        manager?.stopUpdatingLocation()
        manager = nil
    }

    private func finish(_ result: Result<CLLocation, Failure>) {
        let callback = completion
        cancel()
        callback?(result)
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard manager === self.manager else { return }
        switch manager.authorizationStatus {
        case .notDetermined:
            break
        case .denied:
            finish(.failure(.denied))
        case .restricted:
            finish(.failure(.restricted))
        case .authorizedAlways:
            // On macOS, authorizedAlways is the SDK's alias for authorized.
            // Core Location also reports the initial status after delegate assignment.
            guard attempts == 0 else { return }
            attempts = 1
            manager.requestLocation()
        @unknown default:
            finish(.failure(.unavailable))
        }
    }

    private func retryOrFail(_ manager: CLLocationManager) {
        // A single stale fix or transient positioning error may precede a fresh one.
        guard attempts == 1 else { return finish(.failure(.unavailable)) }
        attempts += 1
        manager.requestLocation()
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard manager === self.manager, attempts > 0 else { return }
        guard manager.authorizationStatus == .authorizedAlways else {
            return locationManagerDidChangeAuthorization(manager)
        }
        let now = Date()
        let location = locations.last { fix in
            CLLocationCoordinate2DIsValid(fix.coordinate)
                && (0...10_000).contains(fix.horizontalAccuracy)
                && (-5...60).contains(now.timeIntervalSince(fix.timestamp))
        }
        guard let location else { return retryOrFail(manager) }
        finish(.success(location))
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        guard manager === self.manager else { return }
        let code = (error as? CLError)?.code
        if manager.authorizationStatus == .restricted {
            finish(.failure(.restricted))
        } else if manager.authorizationStatus == .denied || code == .denied {
            finish(.failure(.denied))
        } else if code == .locationUnknown && manager.authorizationStatus == .authorizedAlways {
            retryOrFail(manager)
        } else {
            finish(.failure(.unavailable))
        }
    }
}
