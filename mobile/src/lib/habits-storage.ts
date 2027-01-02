import { storage, STORAGE_KEYS } from "./storage";
import { logger } from "./logger";
import { localDateStr } from "./dates";
import * as Notifications from "expo-notifications";

export type HabitStatus = "pending" | "active" | "asking" | "done" | "missed";
export type CalendarSync = "none" | "apple" | "google";

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  scheduledTime: string; // "HH:MM"
  nudgeBefore: 10 | 15;
  duration: number; // minutes
  status: HabitStatus;
  nudgeSent: boolean;
  answeredViaPopup: boolean;
  manualChangeUsed: boolean;
  calendarSync?: CalendarSync;
  calendarEventId?: string;
  notificationId?: string;
}

export interface HabitsState {
  habits: Habit[];
  lastResetDate: string;
}

export function todayStr() {
  return localDateStr();
}

export function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function shiftTime(hhmm: string, delta: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + delta;
  const wrap = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrap / 60)).padStart(2, "0")}:${String(wrap % 60).padStart(2, "0")}`;
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function computeStatus(habit: Habit): HabitStatus {
  if (habit.status === "done" || habit.status === "missed") return habit.status;
  if (habit.answeredViaPopup) return habit.status;

  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const startMins = hhmmToMinutes(habit.scheduledTime);
  // Habits reset at midnight, so one that runs past it asks just before
  const endMins = Math.min(startMins + habit.duration, 23 * 60 + 59);

  if (nowMins >= endMins) return "asking";
  if (nowMins >= startMins) return "active";
  return "pending";
}

/** On a new local day, returns the habits reset for it; otherwise the same state. */
export function rolloverHabits(state: HabitsState): HabitsState {
  if (state.lastResetDate === todayStr()) return state;
  return {
    habits: state.habits.map((h) => ({
      ...h,
      status: "pending" as HabitStatus,
      nudgeSent: false,
      answeredViaPopup: false,
      manualChangeUsed: false,
    })),
    lastResetDate: todayStr(),
  };
}

export async function loadHabits(): Promise<HabitsState> {
  const saved = await storage.get<HabitsState>(STORAGE_KEYS.HABITS);
  const base = saved ?? { habits: [], lastResetDate: todayStr() };
  return rolloverHabits(base);
}

export async function saveHabits(state: HabitsState): Promise<void> {
  await storage.set(STORAGE_KEYS.HABITS, state);

  // Snapshot the day's completion into history
  try {
    const history =
      (await storage.get<Record<string, Record<string, boolean>>>(
        STORAGE_KEYS.HABITS_HISTORY
      )) ?? {};
    history[state.lastResetDate] = Object.fromEntries(
      state.habits.map((h) => [h.id, h.status === "done"])
    );
    // Prune history older than 30 days
    const keys = Object.keys(history).sort();
    if (keys.length > 30) {
      keys.slice(0, keys.length - 30).forEach((k) => delete history[k]);
    }
    await storage.set(STORAGE_KEYS.HABITS_HISTORY, history);
  } catch (err) {
    logger.error("habits-storage", "saveHabits: history snapshot failed", err);
  }
}

export async function loadHabitHistory(): Promise<
  Record<string, Record<string, boolean>>
> {
  return (
    (await storage.get<Record<string, Record<string, boolean>>>(
      STORAGE_KEYS.HABITS_HISTORY
    )) ?? {}
  );
}

const nudgeId = (habitId: string) => `habit-nudge-${habitId}`;

/** Schedule a daily local nudge notification for a habit, replacing any earlier one. */
export async function scheduleHabitNudge(
  habit: Habit
): Promise<string | undefined> {
  try {
    const [h, m] = habit.scheduledTime.split(":").map(Number);
    const nudgeMins = h * 60 + m - habit.nudgeBefore;
    const wrapped = ((nudgeMins % 1440) + 1440) % 1440;
    const nudgeH = Math.floor(wrapped / 60);
    const nudgeM = wrapped % 60;

    const id = await Notifications.scheduleNotificationAsync({
      identifier: nudgeId(habit.id),
      content: {
        title: `${habit.emoji} ${habit.name}`,
        body: `Starting in ${habit.nudgeBefore} minutes — get ready!`,
        data: { type: "habit_nudge", habitId: habit.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: nudgeH,
        minute: nudgeM,
      },
    });
    return id;
  } catch (err) {
    logger.error(
      "habits-storage",
      `scheduleHabitNudge failed for habit "${habit.name}"`,
      err
    );
    return undefined;
  }
}

/** Schedules any nudge that's missing, e.g. for habits saved by versions where scheduling failed. */
export async function ensureHabitNudges(habits: Habit[]): Promise<void> {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    const scheduled = new Set(all.map((n) => n.identifier));
    // Left behind by habits deleted in an earlier version
    for (const n of all) {
      const { type, habitId } = n.content.data ?? {};
      if (type === "habit_nudge" && !habits.some((h) => h.id === habitId)) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }
    for (const habit of habits) {
      if (scheduled.has(nudgeId(habit.id))) continue;
      await cancelHabitNudge(habit); // an older version's random id
      await scheduleHabitNudge(habit);
    }
  } catch (err) {
    logger.warn("habits-storage", "ensureHabitNudges failed", err);
  }
}

export async function cancelHabitNudge(habit: Habit): Promise<void> {
  // ensureHabitNudges doesn't store the id it makes, so cancel both
  for (const id of new Set([nudgeId(habit.id), habit.notificationId])) {
    if (!id) continue;
    await Notifications.cancelScheduledNotificationAsync(id).catch((err) =>
      logger.warn("habits-storage", "cancelHabitNudge failed", err)
    );
  }
}
