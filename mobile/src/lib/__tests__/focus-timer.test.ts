import {
  extendTimer, focusMinutes, idleTimer, pauseTimer, remainingSec, resumeTimer, startTimer, tickTimer,
} from "../focus-timer";

const T0 = 1_000_000;
const min = 60_000;

test("time keeps passing while the app is in the background", () => {
  const t = startTimer(1500, T0);
  expect(remainingSec(t, T0 + 10 * min)).toBe(900); // no ticks happened in between
});

test("the session completes once its end time has passed", () => {
  const t = startTimer(600, T0);
  expect(tickTimer(t, T0 + 9 * min)).toBe(t);
  expect(tickTimer(t, T0 + 25 * min).status).toBe("done");
});

test("paused time is not used up and not counted as focus", () => {
  let t = startTimer(600, T0);
  t = pauseTimer(t, T0 + 2 * min);
  expect(remainingSec(t, T0 + 60 * min)).toBe(480);
  t = resumeTimer(t, T0 + 60 * min);
  expect(tickTimer(t, T0 + 67 * min).status).toBe("active");
  t = tickTimer(t, T0 + 68 * min);
  expect(t.status).toBe("done");
  expect(focusMinutes(t)).toBe(10);
});

test("extending adds time and counts it", () => {
  const t = extendTimer(startTimer(600, T0), 300);
  expect(remainingSec(t, T0)).toBe(900);
  expect(focusMinutes(t)).toBe(15);
});

test("a very short session counts as one minute", () => {
  expect(focusMinutes(startTimer(30, T0))).toBe(1);
});

test("an idle timer shows its full length", () => {
  expect(remainingSec(idleTimer(300), T0)).toBe(300);
});
