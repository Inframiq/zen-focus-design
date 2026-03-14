import * as TaskManager from "expo-task-manager";
import * as BackgroundFetch from "expo-background-fetch";
import { storage, STORAGE_KEYS } from "./storage";
import { showLockLiftedNotification } from "./notifications";

export const BACKGROUND_LOCK_CHECK = "BACKGROUND_LOCK_CHECK";

TaskManager.defineTask(BACKGROUND_LOCK_CHECK, async () => {
  try {
    const profile = await storage.get<{ token: string }>(STORAGE_KEYS.PROFILE);
    if (!profile?.token) return BackgroundFetch.BackgroundFetchResult.NoData;

    const apiUrl = process.env.EXPO_PUBLIC_API_URL || "http://localhost:8001";
    const res = await fetch(`${apiUrl}/focus/lock/active`, {
      headers: { Authorization: `Bearer ${profile.token}` },
    });

    if (res.status === 404 || !res.ok) {
      // Lock expired — check if we had one before
      const hadLock = await storage.get<boolean>("zen_had_active_lock");
      if (hadLock) {
        await storage.remove("zen_had_active_lock");
        await showLockLiftedNotification();
      }
      return BackgroundFetch.BackgroundFetchResult.NewData;
    }

    const lock = await res.json();
    if (lock?.is_active) {
      await storage.set("zen_had_active_lock", true);
    }

    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function registerBackgroundTask(): Promise<void> {
  try {
    await BackgroundFetch.registerTaskAsync(BACKGROUND_LOCK_CHECK, {
      minimumInterval: 60 * 15, // 15 minutes
      stopOnTerminate: false,
      startOnBoot: true,
    });
  } catch {}
}
