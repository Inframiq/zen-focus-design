import { localDateStr } from "./dates";
import type { FinishedFocus } from "./pomodoro";
import { storage, STORAGE_KEYS } from "./storage";

// Ladder task durations in order (must match use-home-stats DEFAULT)
const LADDER_DURATIONS = [30, 60, 120, 180, 300];

/** Adds a finished round to today's minutes and challenge ladder on this phone. */
export async function recordFocus({ minutes, durationSec, endedAt }: FinishedFocus): Promise<void> {
  const today = localDateStr();
  if (localDateStr(new Date(endedAt)) !== today) return; // finished on an earlier day, while the app was closed

  const focus = await storage.get<{ date: string; minutes: number }>(STORAGE_KEYS.FOCUS_MINUTES_TODAY);
  const before = focus?.date === today ? focus.minutes : 0;
  await storage.set(STORAGE_KEYS.FOCUS_MINUTES_TODAY, { date: today, minutes: before + minutes });

  const ladder = await storage.get<{ date: string; count: number }>(STORAGE_KEYS.LADDER_PROGRESS);
  const count = ladder?.date === today ? ladder.count : 0;
  if (LADDER_DURATIONS[count] === durationSec) {
    await storage.set(STORAGE_KEYS.LADDER_PROGRESS, { date: today, count: count + 1 });
  }
}
