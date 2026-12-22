import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { applyReminders, loadReminderPrefs, saveReminderPref } from "../reminders";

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
