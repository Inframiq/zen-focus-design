/**
 * Focus timer state, based on the clock rather than on counting ticks, so it
 * stays right while the app is in the background or has been restarted.
 */
export interface FocusTimer {
  status: "idle" | "active" | "paused" | "done";
  /** Planned length, including extensions. */
  durationSec: number;
  /** When an active session ends (ms since epoch). */
  endsAt: number | null;
  /** What was left when paused. */
  pausedSec: number | null;
  title: string | null;
}

export function idleTimer(durationSec: number): FocusTimer {
  return { status: "idle", durationSec, endsAt: null, pausedSec: null, title: null };
}

export function startTimer(durationSec: number, now: number, title: string | null = null): FocusTimer {
  return { status: "active", durationSec, endsAt: now + durationSec * 1000, pausedSec: null, title };
}

export function remainingSec(t: FocusTimer, now: number): number {
  if (t.status === "done") return 0;
  if (t.status === "paused") return t.pausedSec ?? 0;
  if (t.status === "active" && t.endsAt !== null) return Math.max(0, Math.ceil((t.endsAt - now) / 1000));
  return t.durationSec;
}

export function pauseTimer(t: FocusTimer, now: number): FocusTimer {
  return { ...t, status: "paused", pausedSec: remainingSec(t, now), endsAt: null };
}

export function resumeTimer(t: FocusTimer, now: number): FocusTimer {
  return { ...t, status: "active", endsAt: now + (t.pausedSec ?? 0) * 1000, pausedSec: null };
}

export function extendTimer(t: FocusTimer, seconds: number): FocusTimer {
  if (t.endsAt === null) return t;
  return { ...t, durationSec: t.durationSec + seconds, endsAt: t.endsAt + seconds * 1000 };
}

/** Marks an active session done once its end time has passed; otherwise returns it unchanged. */
export function tickTimer(t: FocusTimer, now: number): FocusTimer {
  if (t.status !== "active" || t.endsAt === null || now < t.endsAt) return t;
  return { ...t, status: "done", endsAt: null };
}

/** Focus time to record for a completed session. Pauses aren't included. */
export function focusMinutes(t: FocusTimer): number {
  return Math.max(1, Math.round(t.durationSec / 60));
}
