import BackgroundTasks
import Flutter

/// Registers and handles BGAppRefreshTask for iOS.
/// Fires approximately every 5–15 minutes (iOS decides actual timing).
/// Cannot read screen time — sends a heartbeat to the backend instead.
class BackgroundFetchHandler {

    static let taskIdentifier = "com.aimonk.app.usage_heartbeat"

    /// Call once in AppDelegate.application(_:didFinishLaunchingWithOptions:)
    static func register() {
        BGTaskScheduler.shared.register(
            forTaskWithIdentifier: taskIdentifier,
            using: nil
        ) { task in
            Self.handleAppRefresh(task: task as! BGAppRefreshTask)
        }
    }

    /// Schedule the next background fetch. Call after every execution.
    static func scheduleNext() {
        let request = BGAppRefreshTaskRequest(identifier: taskIdentifier)
        request.earliestBeginDate = Date(timeIntervalSinceNow: 5 * 60) // 5 minutes
        do {
            try BGTaskScheduler.shared.submit(request)
        } catch {
            print("[AI Monk] BGTask schedule failed: \(error)")
        }
    }

    private static func handleAppRefresh(task: BGAppRefreshTask) {
        // Always re-schedule before doing any work
        scheduleNext()

        task.expirationHandler = {
            task.setTaskCompleted(success: false)
        }

        // Notify the Flutter side via NotificationCenter.
        // AppDelegate bridges this to a Flutter MethodChannel call
        // which triggers UsageReporter.runReport() in Dart.
        NotificationCenter.default.post(
            name: NSNotification.Name("AIMonkBgFetch"),
            object: nil
        )

        task.setTaskCompleted(success: true)
    }
}
