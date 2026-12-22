import * as Notifications from "expo-notifications";
import { logger } from "./logger";
import { storage, STORAGE_KEYS } from "./storage";

export interface ReminderPrefs {
  morning: boolean;
  evening: boolean;
  /** Notify when a focus session finishes. */
  focus: boolean;
}

const DEFAULTS: ReminderPrefs = { morning: true, evening: true, focus: true };

const DAILY = {
  morning: {
    hour: 8,
    content: { title: "Morning practice", body: "Your mind is clearest now. Begin with one focus session.", data: { url: "/focus" } },
  },
  evening: {
    hour: 20,
    content: { title: "Evening reflection", body: "Take a moment to look back on today.", data: { url: "/reflection" } },
  },
} as const;

export async function loadReminderPrefs(): Promise<ReminderPrefs> {
  return { ...DEFAULTS, ...(await storage.get<Partial<ReminderPrefs>>(STORAGE_KEYS.REMINDER_PREFS)) };
}

/** Makes the scheduled notifications match the switches. Safe to call repeatedly. */
export async function applyReminders(): Promise<void> {
  const prefs = await loadReminderPrefs();
  for (const key of ["morning", "evening"] as const) {
    const identifier = `reminder-${key}`;
    try {
      if (!prefs[key]) {
        await Notifications.cancelScheduledNotificationAsync(identifier);
        continue;
      }
      await Notifications.scheduleNotificationAsync({
        identifier, // same id each time, so this replaces rather than adds
        content: { ...DAILY[key].content },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: DAILY[key].hour, minute: 0 },
      });
    } catch (err) {
      logger.warn("reminders", `could not update the ${key} reminder`, err);
    }
  }
}

export async function saveReminderPref(key: keyof ReminderPrefs, on: boolean): Promise<void> {
  await storage.set(STORAGE_KEYS.REMINDER_PREFS, { ...(await loadReminderPrefs()), [key]: on });
  await applyReminders();
}

const FOCUS_DONE_ID = "focus-session-done";

/** Tells the user when a session ends, even if the app is in the background. */
export async function scheduleFocusDone(endsAt: number): Promise<void> {
  if (!(await loadReminderPrefs()).focus) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: FOCUS_DONE_ID,
      content: { title: "Session complete", body: "Well done. Your focus grows stronger.", data: { url: "/focus" } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(endsAt) },
    });
  } catch (err) {
    logger.warn("reminders", "could not schedule the session alert", err);
  }
}

export async function cancelFocusDone(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(FOCUS_DONE_ID);
  } catch (err) {
    logger.warn("reminders", "could not cancel the session alert", err);
  }
}
