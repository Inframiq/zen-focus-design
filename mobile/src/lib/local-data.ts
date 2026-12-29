import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { logger } from "./logger";
import { resetDistractionCount, setAccessibilityConsent } from "./native-lock";
import { storage, STORAGE_KEYS } from "./storage";

/** Removes this app's data and reminders from the phone. Keeps the Supabase sign-in. */
export async function clearLocalData(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith("zen_") || k.startsWith("@zen_")));
  await silenceLocalReminders();
  // The next person on this phone has to agree for themselves
  await resetDistractionCount();
  await setAccessibilityConsent(false).catch((err) =>
    logger.error("local-data", "could not withdraw accessibility consent", err)
  );
}

/** On sign-out: stops everything that would still notify about this account. Signing in restarts it. */
export async function silenceLocalReminders(): Promise<void> {
  await storage.remove(STORAGE_KEYS.SCREEN_GUARD);
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (err) {
    logger.warn("local-data", "could not cancel reminders", err);
  }
}

/**
 * Ties the data on this phone to one account. Call before showing a signed-in
 * user anything: if someone else used this phone last, their data is removed.
 */
export async function claimLocalData(userId: string): Promise<void> {
  const owner = await storage.get<string>(STORAGE_KEYS.DATA_OWNER);
  if (owner === userId) return;
  if (owner) await clearLocalData();
  await storage.set(STORAGE_KEYS.DATA_OWNER, userId);
}
