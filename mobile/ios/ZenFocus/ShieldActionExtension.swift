import ManagedSettings
import UIKit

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
        switch action {
        case .primaryButtonPressed:
            // Open Zen Focus to the lock/reflection screen
            // Deep link via URL scheme
            if let url = URL(string: "zenfocus://lock") {
                DispatchQueue.main.async {
                    // Extensions can't open URLs directly; post to host app via UserDefaults
                    UserDefaults(suiteName: "group.com.zenfocus.app")?
                        .set("lock", forKey: "pending_navigation")
                }
            }
            completionHandler(.defer) // Keep shield up until unlock happens

        case .secondaryButtonPressed:
            completionHandler(.defer) // Stay on shield

        @unknown default:
            completionHandler(.defer)
        }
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
