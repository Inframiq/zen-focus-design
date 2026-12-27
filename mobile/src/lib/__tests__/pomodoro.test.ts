import {
  BREAK_SEC, LONG_BREAK_SEC, endRound, extend, newSet, pause, restore, resume, roundsDone,
  setFocusLength, setRounds, skipBreak, startRound, startSingle, tick, upcomingAlerts,
} from "../pomodoro";
import { idleTimer, startTimer } from "../focus-timer";

const T0 = 1_000_000;
const min = 60_000;

test("a finished round is counted once and its break starts by itself", () => {
  const { next, finished } = tick(startRound(newSet(), T0), T0 + 25 * min);
  expect(finished).toEqual({ minutes: 25, durationSec: 1500, endedAt: T0 + 25 * min });
  expect(next.phase).toBe("break");
  expect(next.timer.endsAt).toBe(T0 + 30 * min);
  expect(roundsDone(next)).toBe(1);
  expect(tick(next, T0 + 26 * min)).toEqual({ next, finished: null });
});

test("nothing changes before the end", () => {
  const p = startRound(newSet(), T0);
  expect(tick(p, T0 + 24 * min).next).toBe(p);
});

test("after a break the next round waits, and nothing more is counted", () => {
  const onBreak = tick(startRound(newSet(), T0), T0 + 25 * min).next;
  const { next, finished } = tick(onBreak, T0 + 30 * min);
  expect(finished).toBeNull();
  expect(next.timer.status).toBe("idle");
  expect(next.round).toBe(2);
});

test("coming back hours later counts one round, not several", () => {
  const { next, finished } = tick(startRound(newSet(), T0), T0 + 600 * min);
  expect(finished?.minutes).toBe(25);
  expect(finished?.endedAt).toBe(T0 + 25 * min);
  expect(next.timer.status).toBe("idle");
  expect(next.round).toBe(2);
});

test("the fourth round earns a long break, then a new set begins", () => {
  let p = newSet();
  let now = T0;
  for (let round = 1; round <= 4; round++) {
    expect(p.round).toBe(round);
    p = tick(startRound(p, now), (now += 25 * min)).next;
    expect(p.timer.durationSec).toBe(round === 4 ? LONG_BREAK_SEC : BREAK_SEC);
    if (round === 4) expect(roundsDone(p)).toBe(4);
    p = skipBreak(p, now);
  }
  expect(p.round).toBe(1);
  expect(roundsDone(p)).toBe(0);
});

test("the user chooses how many rounds come before the long break", () => {
  let p = tick(startRound(setRounds(newSet(), 2), T0), T0 + 25 * min).next;
  expect(p.phase).toBe("break");
  p = skipBreak(p, T0);
  expect(p.rounds).toBe(2);
  expect(setRounds(p, 1).rounds).toBe(2); // round 2 is already up
  expect(tick(startRound(p, T0), T0 + 25 * min).next.phase).toBe("longBreak");
  expect(setRounds(newSet(), 99).rounds).toBe(8);
});

test("a timer saved before rounds could be chosen has four", () => {
  const { rounds: _, ...old } = newSet();
  expect(restore(old as ReturnType<typeof newSet>, T0).rounds).toBe(4);
});

test("giving up a round keeps the round and counts nothing", () => {
  const second = skipBreak(tick(startRound(newSet(), T0), T0 + 25 * min).next, T0);
  const p = endRound(pause(startRound(second, T0), T0 + min), T0 + min);
  expect(p.round).toBe(2);
  expect(p.timer.status).toBe("idle");
  expect(tick(p, T0 + 999 * min).finished).toBeNull();
});

test("extra time counts, paused time doesn't, and the chosen length is kept", () => {
  let p = extend(startRound(setFocusLength(newSet(), 600), T0), 300);
  p = resume(pause(p, T0 + 5 * min), T0 + 60 * min);
  const { next, finished } = tick(p, T0 + 70 * min);
  expect(finished?.minutes).toBe(15);
  expect(skipBreak(next, T0).timer.durationSec).toBe(600);
});

test("a challenge from Home is one session without a break", () => {
  const { next, finished } = tick(startSingle(newSet(), 30, T0, "First step"), T0 + min);
  expect(finished?.durationSec).toBe(30);
  expect(next.timer.status).toBe("done");
  expect(next.phase).toBe("focus");
  expect(endRound(next, T0).single).toBe(false);
});

test("a challenge between rounds doesn't lose the rounds already done", () => {
  const onBreak = tick(startRound(newSet(), T0), T0 + 25 * min).next;
  const after = endRound(tick(startSingle(onBreak, 60, T0, "x"), T0 + min).next, T0 + min);
  expect(after.round).toBe(2);
  expect(after.single).toBe(false);
});

test("a timer saved by the previous version still finishes and counts", () => {
  expect(restore(idleTimer(600), T0).single).toBe(false);
  const { finished } = tick(restore(startTimer(600, T0), T0), T0 + 10 * min);
  expect(finished?.minutes).toBe(10);
});

test("an old set starts over but keeps the chosen length", () => {
  const waiting = skipBreak(tick(startRound(setFocusLength(newSet(), 2700), T0), T0 + 45 * min).next, T0);
  expect(restore(waiting, T0 + 60 * min).round).toBe(2);
  const later = restore(waiting, T0 + 24 * 60 * min);
  expect(later.round).toBe(1);
  expect(later.focusSec).toBe(2700);
});

test("alerts cover the end of the round and of the break, as the app may be closed", () => {
  const p = startRound(newSet(), T0);
  expect(upcomingAlerts(p).map((a) => [a.id, a.at])).toEqual([
    ["focus-session-done", T0 + 25 * min],
    ["focus-break-done", T0 + 30 * min],
  ]);
  const onBreak = tick(p, T0 + 25 * min).next;
  expect(upcomingAlerts(onBreak).map((a) => a.at)).toEqual([T0 + 30 * min]);
  expect(upcomingAlerts(pause(p, T0))).toEqual([]);
  expect(upcomingAlerts(startSingle(newSet(), 60, T0, "x"))).toHaveLength(1);
});
