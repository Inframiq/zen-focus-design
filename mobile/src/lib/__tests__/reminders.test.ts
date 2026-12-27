import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { newSet, startRound, upcomingAlerts } from "../pomodoro";
import { applyReminders, loadReminderPrefs, saveReminderPref, setTimerAlerts } from "../reminders";

const ids = async () => (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier).sort();

beforeEach(async () => {
  await AsyncStorage.clear();
  await Notifications.cancelAllScheduledNotificationsAsync();
});

test("switches that are on schedule one daily reminder each, however often applied", async () => {
  await applyReminders();
  await applyReminders();
  expect(await ids()).toEqual(["reminder-evening", "reminder-morning"]);
});

test("switching a reminder off cancels it and is remembered", async () => {
  await applyReminders();
  await saveReminderPref("morning", false);
  expect(await ids()).toEqual(["reminder-evening"]);
  expect((await loadReminderPrefs()).morning).toBe(false);
  await applyReminders();
  expect(await ids()).toEqual(["reminder-evening"]);
});

test("timer alerts replace each other, and pausing right after starting leaves none", async () => {
  const alerts = upcomingAlerts(startRound(newSet(), Date.now()));
  await setTimerAlerts(alerts);
  await setTimerAlerts(alerts);
  expect(await ids()).toEqual(["focus-break-done", "focus-session-done"]);
  setTimerAlerts(alerts);
  await setTimerAlerts([]);
  expect(await ids()).toEqual([]);
});
