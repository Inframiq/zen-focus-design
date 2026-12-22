import * as Notifications from "expo-notifications";
import { storage, STORAGE_KEYS } from "./storage";

export interface Guard {
  apps: string[]; // display names
  intervalMin: number;
  startedAt: number; // ms since epoch
}

const NUDGE_ID = "screen-guard-nudge";

export const loadGuard = () => storage.get<Guard>(STORAGE_KEYS.SCREEN_GUARD);

/** Nudges at a fixed interval until stopped. It can't see which app is open. */
export async function startGuard(apps: string[], intervalMin: number, now = Date.now()): Promise<Guard> {
  await Notifications.scheduleNotificationAsync({
    identifier: NUDGE_ID,
    content: {
      title: "Are you where you meant to be?",
      body: `If you've drifted to ${apps.join(", ")}, this is your moment to step away.`,
      data: { type: "screen_guard" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: intervalMin * 60,
      repeats: true,
    },
  });
  const guard = { apps, intervalMin, startedAt: now };
  await storage.set(STORAGE_KEYS.SCREEN_GUARD, guard);
  return guard;
}

export async function stopGuard(): Promise<void> {
  await storage.remove(STORAGE_KEYS.SCREEN_GUARD);
  await Notifications.cancelScheduledNotificationAsync(NUDGE_ID);
}

export function guardProgress(guard: Guard, now: number) {
  const elapsedSec = Math.max(0, Math.floor((now - guard.startedAt) / 1000));
  const every = guard.intervalMin * 60;
  return { elapsedSec, nudges: Math.floor(elapsedSec / every), nextNudgeSec: every - (elapsedSec % every) };
}
