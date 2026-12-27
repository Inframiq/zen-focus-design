/**
 * Focus rounds with breaks, built on the clock-based focus timer. A break starts by
 * itself when a focus round ends. The next round waits for a tap, so focus time is
 * never counted while nobody is there.
 */
import {
  type FocusTimer, extendTimer, focusMinutes, idleTimer, pauseTimer, resumeTimer, startTimer, tickTimer,
} from "./focus-timer";

export const DEFAULT_ROUNDS = 4;
export const MAX_ROUNDS = 8;
export const DEFAULT_FOCUS_SEC = 25 * 60;
export const BREAK_SEC = 5 * 60;
export const LONG_BREAK_SEC = 15 * 60;
/** After this long without starting the next round, it's a new set. */
const SET_EXPIRES_MS = 2 * 60 * 60 * 1000;

export type Phase = "focus" | "break" | "longBreak";

export interface Pomodoro {
  timer: FocusTimer;
  phase: Phase;
  /** The focus round being done, or just done during a break. Starts at 1. */
  round: number;
  /** How many rounds the user wants before the long break. */
  rounds: number;
  focusSec: number;
  /** One session without breaks or rounds, such as a challenge from Home. */
  single: boolean;
  /** When it began waiting for the next round. */
  waitingSince: number | null;
}

export interface FinishedFocus {
  minutes: number;
  durationSec: number;
  endedAt: number;
}

export function newSet(focusSec: number = DEFAULT_FOCUS_SEC, rounds: number = DEFAULT_ROUNDS): Pomodoro {
  return { timer: idleTimer(focusSec), phase: "focus", round: 1, rounds, focusSec, single: false, waitingSince: null };
}

const waitForRound = (p: Pomodoro, round: number, since: number): Pomodoro =>
  ({ ...newSet(p.focusSec, p.rounds), round, waitingSince: since });

export const setFocusLength = (p: Pomodoro, focusSec: number): Pomodoro =>
  ({ ...p, focusSec, timer: idleTimer(focusSec) });

/** Can't go below the round that's up next. */
export const setRounds = (p: Pomodoro, rounds: number): Pomodoro =>
  ({ ...p, rounds: Math.min(MAX_ROUNDS, Math.max(p.round, rounds)) });

export const startRound = (p: Pomodoro, now: number): Pomodoro =>
  ({ ...p, timer: startTimer(p.focusSec, now), waitingSince: null });

export const startSingle = (p: Pomodoro, durationSec: number, now: number, title: string): Pomodoro =>
  ({
    ...newSet(p.focusSec, p.rounds),
    round: p.phase === "focus" ? p.round : nextRound(p), // the set carries on afterwards
    timer: startTimer(durationSec, now, title),
    single: true,
  });

export const pause = (p: Pomodoro, now: number): Pomodoro => ({ ...p, timer: pauseTimer(p.timer, now) });
export const resume = (p: Pomodoro, now: number): Pomodoro => ({ ...p, timer: resumeTimer(p.timer, now) });
export const extend = (p: Pomodoro, seconds: number): Pomodoro => ({ ...p, timer: extendTimer(p.timer, seconds) });

/** Leaves the current session without counting it. The same round can be started again. */
export const endRound = (p: Pomodoro, now: number): Pomodoro =>
  waitForRound(p, p.round, now);

export const skipBreak = (p: Pomodoro, now: number): Pomodoro => waitForRound(p, nextRound(p), now);

const nextRound = (p: Pomodoro) => (p.round >= p.rounds ? 1 : p.round + 1);

const breakAfter = (p: Pomodoro): { phase: Phase; seconds: number } =>
  p.round >= p.rounds ? { phase: "longBreak", seconds: LONG_BREAK_SEC } : { phase: "break", seconds: BREAK_SEC };

/** Rounds of this set that were finished. */
export const roundsDone = (p: Pomodoro) => (p.phase === "focus" ? p.round - 1 : p.round);

/**
 * Moves on past every end time that has gone by, including while the app was closed.
 * Returns the same object if nothing ended.
 */
export function tick(p: Pomodoro, now: number): { next: Pomodoro; finished: FinishedFocus | null } {
  const endedAt = p.timer.endsAt;
  const timer = tickTimer(p.timer, now);
  if (timer === p.timer || endedAt === null) return { next: p, finished: null };
  if (p.phase !== "focus") return { next: skipBreak(p, endedAt), finished: null };

  const finished = { minutes: focusMinutes(timer), durationSec: timer.durationSec, endedAt };
  if (p.single) return { next: { ...p, timer }, finished };
  const { phase, seconds } = breakAfter(p);
  // The break began when the round ended, not when the app noticed
  const onBreak: Pomodoro = { ...p, phase, timer: startTimer(seconds, endedAt) };
  return { next: tick(onBreak, now).next, finished };
}

/** Reads what was saved, including a plain timer saved by an older version. */
export function restore(saved: Pomodoro | FocusTimer, now: number): Pomodoro {
  if (!("timer" in saved)) {
    if (saved.status === "idle") return newSet();
    return { ...newSet(), timer: saved, single: true };
  }
  const stale = saved.waitingSince !== null && now - saved.waitingSince > SET_EXPIRES_MS;
  const p = { ...saved, rounds: saved.rounds ?? DEFAULT_ROUNDS }; // older versions had no choice
  return stale ? newSet(p.focusSec, p.rounds) : p;
}

export interface TimerAlert {
  id: "focus-session-done" | "focus-break-done";
  at: number;
  title: string;
  body: string;
}

/** What to notify about if nothing changes from here. */
export function upcomingAlerts(p: Pomodoro): TimerAlert[] {
  const at = p.timer.endsAt;
  if (p.timer.status !== "active" || at === null) return [];
  if (p.single) {
    return [{ id: "focus-session-done", at, title: "Session complete", body: "Well done. Your focus grows stronger." }];
  }
  const breakOver = (end: number): TimerAlert => ({
    id: "focus-break-done",
    at: end,
    title: "Break's over",
    body: p.round >= p.rounds ? "Ready for a new set?" : `Ready for round ${p.round + 1} of ${p.rounds}?`,
  });
  if (p.phase !== "focus") return [breakOver(at)];
  const { seconds } = breakAfter(p);
  return [
    {
      id: "focus-session-done",
      at,
      title: `Round ${p.round} of ${p.rounds} done`,
      body: `Take ${seconds / 60} minutes. Your break has started.`,
    },
    breakOver(at + seconds * 1000),
  ];
}
