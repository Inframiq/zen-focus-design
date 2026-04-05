import { storage, STORAGE_KEYS } from "./storage";
import { logger } from "./logger";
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
  return new Date().toISOString().split("T")[0];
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
  const endMins = startMins + habit.duration;

  if (nowMins >= endMins) return "asking";
  if (nowMins >= startMins) return "active";
  return "pending";
}

function resetHabits(state: HabitsState): HabitsState {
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
  return resetHabits(base);
}

export async function saveHabits(state: HabitsState): Promise<void> {
  await storage.set(STORAGE_KEYS.HABITS, state);

  // Snapshot today's completion into history
  try {
    const history =
      (await storage.get<Record<string, Record<string, boolean>>>(
        STORAGE_KEYS.HABITS_HISTORY
      )) ?? {};
    const today = todayStr();
    history[today] = Object.fromEntries(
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

/** Schedule a daily local nudge notification for a habit. */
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
      content: {
        title: `${habit.emoji} ${habit.name}`,
        body: `Starting in ${habit.nudgeBefore} minutes — get ready!`,
        data: { type: "habit_nudge", habitId: habit.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
        repeats: true,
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

export async function cancelHabitNudge(
  notificationId?: string
): Promise<void> {
  if (notificationId) {
    await Notifications.cancelScheduledNotificationAsync(notificationId).catch(
      (err) =>
        logger.warn("habits-storage", "cancelHabitNudge failed", err)
    );
  }
}
