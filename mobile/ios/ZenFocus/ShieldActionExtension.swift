import ManagedSettings

/**
 * ShieldAction extension — handles button taps on the iOS shield screen.
 * When a locked app is opened, iOS shows the shield UI. This extension
 * handles what happens when the user taps "Primary Action" (Reflect & Unlock).
 *
 * Target: ZenFocusShieldAction (separate app extension target in Xcode).
 */
class ShieldActionExtension: ShieldActionDelegate {

    override func handle(action: ShieldAction,
                         for application: ApplicationToken,
                         completionHandler: @escaping (ShieldActionResponse) -> Void) {
        // Every shield hit = user tried to open a social media app = distraction
        incrementDistractionCount()

        switch action {
        case .primaryButtonPressed:
            // Open Zen Focus to the lock/reflection screen
            DispatchQueue.main.async {
                UserDefaults(suiteName: "group.com.zenfocus.app")?
                    .set("lock", forKey: "pending_navigation")
            }
            completionHandler(.defer) // Keep shield up until unlock happens

        case .secondaryButtonPressed:
            completionHandler(.defer) // Stay on shield

        @unknown default:
            completionHandler(.defer)
        }
    }

    private func incrementDistractionCount() {
        let defaults = UserDefaults(suiteName: "group.com.zenfocus.app")
        // Same format as FamilyControlsModule.localToday()
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        let today = formatter.string(from: Date())
        let storedDate = defaults?.string(forKey: "distraction_date") ?? ""
        let count = storedDate == today ? (defaults?.integer(forKey: "distraction_count") ?? 0) : 0
        defaults?.set(today, forKey: "distraction_date")
        defaults?.set(count + 1, forKey: "distraction_count")
    }

    override func handle(action: ShieldAction,
                         for webDomain: WebDomainToken,
                         completionHandler: @escaping (ShieldActionResponse) -> Void) {
        completionHandler(.defer)
    }

    override func handle(action: ShieldAction,
                         for category: ActivityCategoryToken,
                         completionHandler: @escaping (ShieldActionResponse) -> Void) {
        completionHandler(.defer)
    }
}
