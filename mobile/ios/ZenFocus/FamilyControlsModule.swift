import Foundation
import FamilyControls
import DeviceActivity
import ManagedSettings
import React

/**
 * Native module for iOS Screen Time / Family Controls.
 * Exposed to React Native as NativeModules.FamilyControlsModule
 *
 * Requires:
 *  - com.apple.developer.family-controls entitlement
 *  - iOS 16+
 *  - DeviceActivityMonitor extension target
 *  - ShieldAction extension target
 */
@objc(FamilyControlsModule)
class FamilyControlsModule: NSObject {

    private let store = ManagedSettingsStore()
    private let center = AuthorizationCenter.shared

    // MARK: - Authorization

    @objc func requestAuthorization(_ resolve: @escaping RCTPromiseResolveBlock,
                                    rejecter reject: @escaping RCTPromiseRejectBlock) {
        Task {
            do {
                try await center.requestAuthorization(for: .individual)
                resolve(true)
            } catch {
                reject("AUTH_ERROR", error.localizedDescription, error)
            }
        }
    }

    @objc func getAuthorizationStatus(_ resolve: RCTPromiseResolveBlock,
                                       rejecter reject: RCTPromiseRejectBlock) {
        let status = center.authorizationStatus
        switch status {
        case .approved:  resolve("approved")
        case .denied:    resolve("denied")
        case .notDetermined: resolve("notDetermined")
        @unknown default: resolve("unknown")
        }
    }

    // MARK: - App Blocking

    /**
     * Not available yet. iOS identifies apps by opaque tokens that only the
     * FamilyActivityPicker can provide; they can't be made from bundle IDs. This
     * fails rather than reporting a lock that blocks nothing.
     */
    @objc func lockApps(_ appIds: [String],
                         resolver resolve: @escaping RCTPromiseResolveBlock,
                         rejecter reject: @escaping RCTPromiseRejectBlock) {
        reject("NOT_AVAILABLE", "App blocking isn't available on iOS yet.", nil)
    }

    /** Remove all shields. */
    @objc func clearLock(_ resolve: @escaping RCTPromiseResolveBlock,
                          rejecter reject: @escaping RCTPromiseRejectBlock) {
        store.shield.applications = nil
        store.shield.applicationCategories = nil

        let defaults = UserDefaults(suiteName: "group.com.zenfocus.app")
        defaults?.removeObject(forKey: "locked_apps")
        defaults?.set(false, forKey: "lock_active")

        resolve(true)
    }

    // MARK: - DeviceActivity Monitoring

    /**
     * Start monitoring using DeviceActivityMonitor extension.
     * Pass ISO8601 end time; the monitor extension will fire when the schedule ends.
     */
    @objc func startMonitoring(_ endsAtISO: String,
                                resolver resolve: @escaping RCTPromiseResolveBlock,
                                rejecter reject: @escaping RCTPromiseRejectBlock) {
        let center = DeviceActivityCenter()
        let activityName = DeviceActivityName("com.zenfocus.focuslock")

        guard let endsAt = Self.parseISO(endsAtISO) else {
            reject("DATE_ERROR", "Invalid date format", nil)
            return
        }

        let cal = Calendar.current
        let startComps = cal.dateComponents([.hour, .minute], from: Date())
        let endComps   = cal.dateComponents([.hour, .minute], from: endsAt)

        let schedule = DeviceActivitySchedule(
            intervalStart: DateComponents(hour: startComps.hour, minute: startComps.minute),
            intervalEnd:   DateComponents(hour: endComps.hour,   minute: endComps.minute),
            repeats: false
        )

        do {
            try center.startMonitoring(activityName, during: schedule)
            resolve(true)
        } catch {
            reject("MONITOR_ERROR", error.localizedDescription, error)
        }
    }

    @objc func stopMonitoring(_ resolve: RCTPromiseResolveBlock,
                               rejecter reject: RCTPromiseRejectBlock) {
        let center = DeviceActivityCenter()
        center.stopMonitoring()
        resolve(true)
    }

    // MARK: - Distraction Count

    /** Return today's distraction count. Resets automatically at midnight. */
    @objc func getDistractionCount(_ resolve: RCTPromiseResolveBlock,
                                    rejecter reject: RCTPromiseRejectBlock) {
        let defaults = UserDefaults(suiteName: "group.com.zenfocus.app")
        let today = Self.localToday()
        let storedDate = defaults?.string(forKey: "distraction_date") ?? ""
        let count = storedDate == today ? (defaults?.integer(forKey: "distraction_count") ?? 0) : 0
        resolve(count)
    }

    /** Reset today's distraction count to zero. */
    @objc func resetDistractionCount(_ resolve: RCTPromiseResolveBlock,
                                      rejecter reject: RCTPromiseRejectBlock) {
        let defaults = UserDefaults(suiteName: "group.com.zenfocus.app")
        let today = Self.localToday()
        defaults?.set(today, forKey: "distraction_date")
        defaults?.set(0, forKey: "distraction_count")
        resolve(true)
    }

    // MARK: - Dates

    /// Accepts times with or without fractional seconds; the default parser rejects the former.
    private static func parseISO(_ text: String) -> Date? {
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: text) { return date }
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.date(from: text)
    }

    /// yyyy-MM-dd in the phone's timezone. ShieldActionExtension must use the same format.
    private static func localToday() -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: Date())
    }

    // MARK: - RCT

    @objc static func requiresMainQueueSetup() -> Bool { false }
}
