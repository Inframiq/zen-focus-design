import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { claimLocalData, clearLocalData, silenceLocalReminders } from "../local-data";
import * as nativeLock from "../native-lock";
import { storage, STORAGE_KEYS } from "../storage";

beforeEach(() => AsyncStorage.clear());

test("the next account on this phone doesn't see the last one's data", async () => {
  await claimLocalData("alice");
  await storage.set(STORAGE_KEYS.COACH_HISTORY, ["private"]);
  await claimLocalData("bob");
  expect(await storage.get(STORAGE_KEYS.COACH_HISTORY)).toBeNull();
});

test("signing back in to the same account keeps its data", async () => {
  await claimLocalData("alice");
  await storage.set(STORAGE_KEYS.HABITS, "mine");
  await claimLocalData("alice");
  expect(await storage.get(STORAGE_KEYS.HABITS)).toBe("mine");
});

test("data from before ownership was tracked is kept", async () => {
  await storage.set(STORAGE_KEYS.HABITS, "mine");
  await claimLocalData("alice");
  expect(await storage.get(STORAGE_KEYS.HABITS)).toBe("mine");
});

test("clearing removes app data and reminders but not the sign-in", async () => {
  await AsyncStorage.setItem("sb-project-auth-token", "token");
  await storage.set(STORAGE_KEYS.HABITS, "mine");
  await Notifications.scheduleNotificationAsync({ content: { title: "x" }, trigger: null });
  await clearLocalData();
  expect(await AsyncStorage.getAllKeys()).toEqual(["sb-project-auth-token"]);
  expect(await Notifications.getAllScheduledNotificationsAsync()).toEqual([]);
});

test("signing out stops this account's reminders but keeps its data", async () => {
  await storage.set(STORAGE_KEYS.HABITS, "mine");
  await storage.set(STORAGE_KEYS.SCREEN_GUARD, { apps: [] });
  await Notifications.scheduleNotificationAsync({ content: { title: "x" }, trigger: null });
  await silenceLocalReminders();
  expect(await Notifications.getAllScheduledNotificationsAsync()).toEqual([]);
  expect(await storage.get(STORAGE_KEYS.SCREEN_GUARD)).toBeNull();
  expect(await storage.get(STORAGE_KEYS.HABITS)).toBe("mine");
});

test("the next account on this phone has to agree to accessibility access itself", async () => {
  const consent = jest.spyOn(nativeLock, "setAccessibilityConsent");
  await claimLocalData("alice");
  expect(consent).not.toHaveBeenCalled();
  await claimLocalData("bob");
  expect(consent).toHaveBeenCalledWith(false);
});
