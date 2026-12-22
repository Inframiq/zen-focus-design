import * as TaskManager from "expo-task-manager";
import * as BackgroundTask from "expo-background-task";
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
      return BackgroundTask.BackgroundTaskResult.Failed;
    }

    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      logger.warn("BackgroundTask", "getSession error", error);
    }

    if (!session?.access_token) {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    const res = await fetch(`${API_URL}/focus/lock/active`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });

    if (res.status === 404 || !res.ok) {
      const hadLock = await storage.get<boolean>("zen_had_active_lock");
      if (hadLock) {
        await storage.remove("zen_had_active_lock");
        await showLockLiftedNotification();
      }
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    const lock = await res.json();
    if (lock?.is_active) {
      await storage.set("zen_had_active_lock", true);
    }

    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (err) {
    logger.error("BackgroundTask", "lock check failed", err);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundTask(): Promise<void> {
  try {
    await BackgroundTask.registerTaskAsync(BACKGROUND_LOCK_CHECK, {
      minimumInterval: 60 * 15, // 15 minutes
    });
  } catch (err) {
    logger.warn("BackgroundTask", "registerBackgroundTask failed", err);
  }
}
