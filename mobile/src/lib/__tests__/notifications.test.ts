import * as Notifications from "expo-notifications";
import { cancelAllLockNotifications, scheduleHalfwayReminder, scheduleLockNotification } from "../notifications";

beforeEach(() => Notifications.cancelAllScheduledNotificationsAsync());

test("the halfway reminder is really scheduled", async () => {
  await scheduleHalfwayReminder(["Instagram"], 900, "15 min");
  const [n] = await Notifications.getAllScheduledNotificationsAsync();
  expect(n.trigger).toMatchObject({ type: "timeInterval", seconds: 900, repeats: false });
});

test("ending a lock leaves other reminders alone", async () => {
  await scheduleHalfwayReminder(["Instagram"], 900, "15 min");
  await Notifications.scheduleNotificationAsync({
    identifier: "habit", content: { title: "Read", data: { type: "habit_nudge" } }, trigger: null,
  });
  await cancelAllLockNotifications();
  const left = await Notifications.getAllScheduledNotificationsAsync();
  expect(left.map((n) => n.identifier)).toEqual(["habit"]);
});

test("leaving the app repeatedly during a lock doesn't pile up notifications", async () => {
  const schedule = jest.spyOn(Notifications, "scheduleNotificationAsync");
  await scheduleLockNotification(["Instagram"], "20 min", "2026-03-01T10:00:00Z");
  await scheduleLockNotification(["Instagram"], "10 min", "2026-03-01T10:00:00Z");
  const ids = schedule.mock.calls.map(([n]) => n.identifier);
  expect(ids[0]).toBeTruthy();
  expect(ids[1]).toBe(ids[0]);
  schedule.mockRestore();
});
