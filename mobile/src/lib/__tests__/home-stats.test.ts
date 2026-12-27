import { lastKnownStats } from "../../hooks/use-home-stats";

jest.mock("../auth-context", () => ({ useAuth: jest.fn() }));

const stats = {
  attentionScore: 70, scoreDelta: 5, streak: 4, weeklyFocusMinutes: 90,
  focusSessionsToday: 2, focusMinutesToday: 50, dailyFocusGoalHours: 3, currentLevel: 2,
};

test("the same day: shows the last values", () => {
  expect(lastKnownStats({ date: "2026-12-28", stats }, "2026-12-28")).toEqual(stats);
});

test("a new day: keeps the streak and goal, but not yesterday's score", () => {
  expect(lastKnownStats({ date: "2026-12-27", stats }, "2026-12-28")).toMatchObject({
    attentionScore: 0, scoreDelta: 0, focusMinutesToday: 0, focusSessionsToday: 0, streak: 4, dailyFocusGoalHours: 3,
  });
});

test("nothing saved: changes nothing", () => {
  expect(lastKnownStats(null, "2026-12-28")).toEqual({});
});
