import ManagedSettings
import ManagedSettingsUI
import UIKit

/**
 * ShieldConfiguration extension — customizes the iOS shield appearance
 * shown when a user tries to open a locked app.
 *
 * Target: ZenFocusShieldConfiguration (separate app extension target).
 */
class ShieldConfigurationExtension: ShieldConfigurationDataSource {

    override func configuration(shielding application: Application) -> ShieldConfiguration {
        return ShieldConfiguration(
            backgroundBlurStyle: UIBlurEffect.Style.systemUltraThinMaterialDark,
            backgroundColor: UIColor(red: 15/255, green: 15/255, blue: 26/255, alpha: 0.95),
            icon: UIImage(systemName: "lock.fill"),
            title: ShieldConfiguration.Label(
                text: "App Locked 🔒",
                color: .white
            ),
            subtitle: ShieldConfiguration.Label(
                text: "This app is locked by Zen Focus.\nReflect with the monk to unlock.",
                color: UIColor(white: 0.65, alpha: 1)
            ),
            primaryButtonLabel: ShieldConfiguration.Label(
                text: "Reflect & Unlock",
                color: .white
            ),
            primaryButtonBackgroundColor: UIColor(red: 59/255, green: 59/255, blue: 143/255, alpha: 1),
            secondaryButtonLabel: ShieldConfiguration.Label(
                text: "Stay focused",
                color: UIColor(white: 0.55, alpha: 1)
            )
        )
    }

    override func configuration(shielding application: Application,
                                 in parentalControlsCategory: ActivityCategory) -> ShieldConfiguration {
        return configuration(shielding: application)
    }
}
