import * as TaskManager from "expo-task-manager";
import * as BackgroundTask from "expo-background-task";
import { supabase } from "./supabase";
import { storage, STORAGE_KEYS } from "./storage";
import { readLockResponse } from "./lock-status";
import { cancelAllLockNotifications, showLockLiftedNotification } from "./notifications";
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

    const status = await readLockResponse(res);
    if (status.kind === "locked") {
      await storage.set(STORAGE_KEYS.HAD_ACTIVE_LOCK, true);
    } else if (status.kind === "none" && (await storage.get<boolean>(STORAGE_KEYS.HAD_ACTIVE_LOCK))) {
      await storage.remove(STORAGE_KEYS.HAD_ACTIVE_LOCK);
      await cancelAllLockNotifications();
      await showLockLiftedNotification();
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
      minimumInterval: 15, // minutes
    });
  } catch (err) {
    logger.warn("BackgroundTask", "registerBackgroundTask failed", err);
  }
}
