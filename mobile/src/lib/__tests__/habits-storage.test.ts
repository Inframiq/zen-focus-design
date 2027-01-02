import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  type Habit, cancelHabitNudge, computeStatus, ensureHabitNudges, loadHabitHistory, loadHabits, rolloverHabits, saveHabits, scheduleHabitNudge,
} from "../habits-storage";

const habit = (over: Partial<Habit> = {}): Habit => ({
  id: "a1", name: "Read", emoji: "📚", scheduledTime: "08:00", nudgeBefore: 10, duration: 20,
  status: "done", nudgeSent: false, answeredViaPopup: true, manualChangeUsed: true, ...over,
});

beforeEach(async () => {
  await AsyncStorage.clear();
  await Notifications.cancelAllScheduledNotificationsAsync();
});
afterEach(() => jest.useRealTimers());

test("a habit reminder is really scheduled, daily, before the habit starts", async () => {
  await scheduleHabitNudge(habit());
  const [n] = await Notifications.getAllScheduledNotificationsAsync();
  expect(n.trigger).toEqual({ type: "daily", hour: 7, minute: 50 });
});

test("rescheduling a habit replaces its reminder instead of adding another", async () => {
  await scheduleHabitNudge(habit());
  await scheduleHabitNudge(habit({ scheduledTime: "09:00" }));
  const all = await Notifications.getAllScheduledNotificationsAsync();
  expect(all.map((n: any) => n.trigger.hour)).toEqual([8]);
});

test("missing reminders are restored for habits saved by older versions", async () => {
  await ensureHabitNudges([habit(), habit({ id: "b2" })]);
  expect(await Notifications.getAllScheduledNotificationsAsync()).toHaveLength(2);
});

test("habits reset just after local midnight while the app stays open", () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 2, 0, 1) });
  const next = rolloverHabits({ habits: [habit()], lastResetDate: "2026-03-01" });
  expect(next.lastResetDate).toBe("2026-03-02");
  expect(next.habits[0]).toMatchObject({ status: "pending", answeredViaPopup: false, manualChangeUsed: false });
});

test("habits are not reset later the same local day", () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 2, 9, 0) }); // UTC date changed at 05:30
  const state = { habits: [habit()], lastResetDate: "2026-03-02" };
  expect(rolloverHabits(state)).toBe(state);
});

test("saved habits load back, and history is filed under their own day", async () => {
  jest.useFakeTimers({ now: new Date(2026, 2, 2, 3, 0) });
  await saveHabits({ habits: [habit()], lastResetDate: "2026-03-02" });
  expect((await loadHabits()).habits[0].status).toBe("done");
  expect(await loadHabitHistory()).toEqual({ "2026-03-02": { a1: true } });
});

test("a habit that runs past midnight still asks for a check-in that evening", () => {
  const late = habit({ scheduledTime: "23:30", duration: 45, status: "pending", answeredViaPopup: false });
  jest.useFakeTimers({ now: new Date(2026, 2, 1, 23, 40) });
  expect(computeStatus(late)).toBe("active");
  jest.setSystemTime(new Date(2026, 2, 1, 23, 59));
  expect(computeStatus(late)).toBe("asking");
});

test("removing a habit also removes a reminder that ensureHabitNudges made", async () => {
  const old = habit({ notificationId: undefined });
  await ensureHabitNudges([old]);
  expect(await Notifications.getAllScheduledNotificationsAsync()).toHaveLength(1);
  await cancelHabitNudge(old);
  expect(await Notifications.getAllScheduledNotificationsAsync()).toHaveLength(0);
});

test("reminders left behind by deleted habits are cleared, and others kept", async () => {
  await scheduleHabitNudge(habit({ id: "deleted" }));
  await Notifications.scheduleNotificationAsync({ identifier: "reminder-morning", content: { title: "" }, trigger: null });
  await ensureHabitNudges([habit({ id: "kept" })]);
  const left = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  expect(left.sort()).toEqual(["habit-nudge-kept", "reminder-morning"]);
});
