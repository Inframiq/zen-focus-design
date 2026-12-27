import * as Notifications from "expo-notifications";
import { logger } from "./logger";
import { ringLikeAlarmClock } from "./native-lock";
import type { TimerAlert } from "./pomodoro";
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

// Android fixes a channel's sound when it's created; a different sound needs a new id
const TIMER_CHANNEL = "timer-ring";
const TIMER_SOUND = "timer_ring.wav"; // android res/raw, and bundled on iOS by app.json

const ALERT_IDS: TimerAlert["id"][] = ["focus-session-done", "focus-break-done"];

// One at a time, so a quick start and pause can't leave an alert behind
let alertQueue: Promise<void> = Promise.resolve();

/** Replaces the timer's alerts. They fire even if the app is closed. Pass [] to clear them. */
export function setTimerAlerts(alerts: TimerAlert[]): Promise<void> {
  alertQueue = alertQueue.then(async () => {
    try {
      for (const id of ALERT_IDS) await Notifications.cancelScheduledNotificationAsync(id);
      if (alerts.length === 0 || !(await loadReminderPrefs()).focus) return;
      await Notifications.setNotificationChannelAsync(TIMER_CHANNEL, {
        name: "Focus timer",
        importance: Notifications.AndroidImportance.MAX,
        sound: TIMER_SOUND,
        vibrationPattern: [0, 500, 200, 500],
      });
      for (const { id, at, title, body } of alerts) {
        await Notifications.scheduleNotificationAsync({
          identifier: id,
          content: { title, body, sound: TIMER_SOUND, data: { url: "/focus" } },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: TIMER_CHANNEL,
          },
        });
        await ringLikeAlarmClock(id, at).catch((err) => logger.warn("reminders", "the alert may be late", err));
      }
    } catch (err) {
      logger.warn("reminders", "could not update the timer alerts", err);
    }
  });
  return alertQueue;
}
