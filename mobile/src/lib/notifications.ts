import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotifications(): Promise<boolean> {
  if (!Device.isDevice) return false;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") return false;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("focus-lock", {
      name: "Focus Lock",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#3B3B8F",
    });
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
      content: {
        title: "These apps are locked 🔒",
        body: `${appNames.join(" & ")} ${appNames.length === 1 ? "is" : "are"} locked for ${remainingFormatted} more.\nTap to reflect with the monk and unlock mindfully.`,
        data: { url: "/lock", endsAt, type: "LOCK_ACTIVE" },
        categoryIdentifier: "LOCK_ACTIONS",
      },
      trigger: null, // immediate
    });
    return id;
  } catch {
    return null;
  }
}

export async function scheduleHalfwayReminder(
  appNames: string[],
  halfwaySecs: number,
  remaining: string
): Promise<void> {
  if (halfwaySecs < 60) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Focus Lock still active 🧘",
      body: `${appNames.join(" & ")} still locked. ${remaining} remaining — stay the course.`,
      data: { type: "LOCK_REMINDER" },
    },
    trigger: { seconds: halfwaySecs, repeats: false } as Notifications.TimeIntervalTriggerInput,
  });
}

export async function cancelAllLockNotifications(): Promise<void> {
  await Notifications.dismissAllNotificationsAsync();
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function showLockLiftedNotification(): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Lock lifted ✦",
      body: "Your focus lock has ended. The apps are available again.",
      data: { type: "LOCK_CLEARED" },
    },
    trigger: null,
  });
}

export async function registerNotificationCategories(): Promise<void> {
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
}
