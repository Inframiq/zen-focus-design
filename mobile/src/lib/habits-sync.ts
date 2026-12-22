import { apiFetch } from "./api";
import type { HabitsState } from "./habits-storage";
import { logger } from "./logger";

let lastSent: string | null = null;

/** Forget what was sent, so the next sync always goes out. */
export function resetHabitSync() {
  lastSent = null;
}

/**
 * Sends habits and today's completions, so the server's score and streak match
 * the phone. Skips if nothing changed; a failed sync is retried on the next call.
 */
export async function syncHabits(token: string, state: HabitsState): Promise<void> {
  const body = JSON.stringify({
    habits: state.habits.map((h) => ({ client_id: h.id, name: h.name, icon: h.emoji, done: h.status === "done" })),
  });
  const signature = `${state.lastResetDate} ${body}`;
  if (signature === lastSent) return;
  lastSent = signature;
  try {
    const res = await apiFetch("/habits/sync", token, { method: "PUT", body });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    if (lastSent === signature) lastSent = null;
    logger.warn("habits-sync", "sync failed, will retry", err);
  }
}
