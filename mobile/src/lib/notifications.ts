import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { logger } from "./logger";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Guard against re-creating the notification channel on every launch.
// Channel creation is idempotent on Android but still involves a system call.
let focusLockChannelReady = false;

export async function registerForPushNotifications(): Promise<boolean> {
  if (!Device.isDevice) return false;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") return false;

  if (Platform.OS === "android" && !focusLockChannelReady) {
    try {
      await Notifications.setNotificationChannelAsync("focus-lock", {
        name: "Focus Lock",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#3B3B8F",
      });
      focusLockChannelReady = true;
    } catch (err) {
      logger.warn(
        "notifications",
        "Failed to create focus-lock notification channel",
        err
      );
    }
  }

  return true;
}

export async function scheduleLockNotification(
  appNames: string[],
  remainingFormatted: string,
  endsAt: string
): Promise<string | null> {
  try {
    const id = await Notifications.scheduleNotificationAsync({
      identifier: "lock-active", // same id each time, so this replaces rather than adds
      content: {
        title: "These apps are locked",
        body: `${appNames.join(" & ")} ${appNames.length === 1 ? "is" : "are"} locked for ${remainingFormatted} more.\nTap to reflect with the monk and unlock mindfully.`,
        data: { url: "/lock", endsAt, type: "LOCK_ACTIVE" },
        categoryIdentifier: "LOCK_ACTIONS",
      },
      trigger: null, // immediate
    });
    return id;
  } catch (err) {
    logger.warn("notifications", "scheduleLockNotification failed", err);
    return null;
  }
}

export async function scheduleHalfwayReminder(
  appNames: string[],
  halfwaySecs: number,
  remaining: string
): Promise<void> {
  if (halfwaySecs < 60) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Focus Lock still active",
        body: `${appNames.join(" & ")} still locked. ${remaining} remaining — stay the course.`,
        data: { type: "LOCK_REMINDER" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: halfwaySecs,
        repeats: false,
      },
    });
  } catch (err) {
    logger.warn("notifications", "scheduleHalfwayReminder failed", err);
  }
}

export async function cancelAllLockNotifications(): Promise<void> {
  try {
    // Only the lock's own: habit nudges and daily reminders must survive.
    const isLock = (data?: Record<string, unknown>) => String(data?.type ?? "").startsWith("LOCK_");
    for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
      if (isLock(n.content.data)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
    for (const n of await Notifications.getPresentedNotificationsAsync()) {
      if (isLock(n.request.content.data)) await Notifications.dismissNotificationAsync(n.request.identifier);
    }
  } catch (err) {
    logger.warn("notifications", "cancelAllLockNotifications failed", err);
  }
}

export async function showLockLiftedNotification(): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Lock lifted",
        body: "Your focus lock has ended. The apps are available again.",
        data: { type: "LOCK_CLEARED" },
      },
      trigger: null,
    });
  } catch (err) {
    logger.warn("notifications", "showLockLiftedNotification failed", err);
  }
}

export async function registerNotificationCategories(): Promise<void> {
  try {
    await Notifications.setNotificationCategoryAsync("LOCK_ACTIONS", [
      {
        identifier: "REFLECT",
        buttonTitle: "Reflect & Unlock",
        options: { opensAppToForeground: true },
      },
      {
        identifier: "KEEP",
        buttonTitle: "Keep it locked",
        options: { opensAppToForeground: false },
      },
    ]);
  } catch (err) {
    logger.warn("notifications", "registerNotificationCategories failed", err);
  }
}
