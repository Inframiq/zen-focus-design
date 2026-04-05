import * as TaskManager from "expo-task-manager";
import * as BackgroundFetch from "expo-background-fetch";
import { supabase } from "./supabase";
import { storage } from "./storage";
import { showLockLiftedNotification } from "./notifications";
import { logger } from "./logger";

export const BACKGROUND_LOCK_CHECK = "BACKGROUND_LOCK_CHECK";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

TaskManager.defineTask(BACKGROUND_LOCK_CHECK, async () => {
  try {
    if (!API_URL) {
      logger.warn(
        "BackgroundTask",
        "EXPO_PUBLIC_API_URL is not set — skipping lock check"
      );
      return BackgroundFetch.BackgroundFetchResult.Failed;
    }

    // Use the Supabase session (persisted in AsyncStorage) to get a fresh token.
    // autoRefreshToken: true means Supabase will silently refresh an expired token.
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      logger.warn("BackgroundTask", "getSession error", error);
    }

    if (!session?.access_token) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const res = await fetch(`${API_URL}/focus/lock/active`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });

    if (res.status === 404 || !res.ok) {
      // Lock expired or doesn't exist — notify if we had one before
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
  } catch (err) {
    logger.error("BackgroundTask", "lock check failed", err);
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
  } catch (err) {
    // Task may already be registered — that's fine
    logger.warn("BackgroundTask", "registerBackgroundTask failed", err);
  }
}
