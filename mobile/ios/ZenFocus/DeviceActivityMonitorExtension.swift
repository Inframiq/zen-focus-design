import DeviceActivity
import ManagedSettings
import UserNotifications

/**
 * DeviceActivityMonitor extension.
 * Fires when the DeviceActivity schedule interval ends (lock expires).
 * Target: ZenFocusMonitor (separate app extension target in Xcode).
 */
class ZenFocusMonitor: DeviceActivityMonitor {

    let store = ManagedSettingsStore()

    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)

        // Remove all shields — lock expired
        store.shield.applications = nil
        store.shield.applicationCategories = nil

        // Update shared state
        let defaults = UserDefaults(suiteName: "group.com.zenfocus.app")
        defaults?.set(false, forKey: "lock_active")
        defaults?.removeObject(forKey: "locked_apps")

        // Fire local notification
        let content = UNMutableNotificationContent()
        content.title = "Lock lifted ✦"
        content.body = "Your focus lock has ended. The apps are available again."
        content.sound = .default

        let request = UNNotificationRequest(
            identifier: "lock-cleared-\(Date().timeIntervalSince1970)",
            content: content,
            trigger: nil
        )
        UNUserNotificationCenter.current().add(request)
    }

    override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name,
                                          activity: DeviceActivityName) {
        super.eventDidReachThreshold(event, activity: activity)
        // Optional: fire nudge notification at halfway point
    }
}
