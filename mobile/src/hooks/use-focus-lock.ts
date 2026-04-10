import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { logger } from "@/lib/logger";
import {
  scheduleLockNotification,
  scheduleHalfwayReminder,
  cancelAllLockNotifications,
  showLockLiftedNotification,
} from "@/lib/notifications";
import { storage } from "@/lib/storage";
import {
  activateNativeLock,
  deactivateNativeLock,
  isAccessibilityEnabled,
  canDrawOverlays,
} from "@/lib/native-lock";
import { Platform } from "react-native";

export interface FocusLock {
  id: string;
  locked_apps: string[];
  duration_minutes: number;
  started_at: string;
  ends_at: string;
  is_active: boolean;
  time_remaining_seconds: number;
  unlocked_early: boolean;
  unlock_reason: string | null;
}

/** Narrows an API response to FocusLock, returning null if the shape is wrong. */
function parseLock(data: unknown): FocusLock | null {
  if (
    data === null ||
    typeof data !== "object" ||
    !("id" in data) ||
    !("ends_at" in data) ||
    !("locked_apps" in data)
  ) {
    return null;
  }
  return data as FocusLock;
}

function formatRemaining(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m} min`;
  return `${secs}s`;
}

export function useFocusLock() {
  const { session } = useAuth();
  const [lock, setLock] = useState<FocusLock | null>(null);
  const [loading, setLoading] = useState(true);
  const prevLockRef = useRef<FocusLock | null>(null);
  // Skip the next scheduled poll after a local create/unlock to avoid stale refetch
  const skipNextPollRef = useRef(false);

  const fetchLock = useCallback(async () => {
    if (!session?.access_token) {
      setLoading(false);
      return;
    }

    if (skipNextPollRef.current) {
      skipNextPollRef.current = false;
      return;
    }

    try {
      const r = await apiFetch("/focus/lock/active", session.access_token);

      if (r.status === 401) {
        // Session expired — Supabase's autoRefreshToken should prevent this,
        // but if it happens, stop polling and let the auth listener handle redirect.
        logger.warn("useFocusLock", "fetchLock: 401 received, session expired");
        setLoading(false);
        return;
      }

      const raw = r.ok ? await r.json() : null;
      const data = raw ? parseLock(raw) : null;

      if (data === null && raw !== null) {
        logger.warn("useFocusLock", "fetchLock: unexpected response shape", raw);
      }

      setLock(data);

      if (!data && prevLockRef.current) {
        await cancelAllLockNotifications();
        await showLockLiftedNotification();
        await storage.remove("zen_had_active_lock");
      }
      if (data) {
        await storage.set("zen_had_active_lock", true);
      }
      prevLockRef.current = data;
    } catch (err) {
      logger.error("useFocusLock", "fetchLock failed", err);
      // Do not clear lock on network error — keep last known state
    }
    setLoading(false);
  }, [session]);

  useEffect(() => {
    fetchLock();
    const interval = setInterval(fetchLock, 30_000);
    return () => clearInterval(interval);
  }, [fetchLock]);

  // Returns null on success, or an error message string on failure.
  const createLock = async (
    apps: string[],
    duration_minutes: number
  ): Promise<string | null> => {
    if (!session?.access_token) return "You're not signed in. Please sign in and try again.";

    // Pre-check native permissions before touching the backend.
    if (Platform.OS === "android") {
      const [accessible, overlay] = await Promise.all([
        isAccessibilityEnabled(),
        canDrawOverlays(),
      ]);
      if (!accessible && !overlay) {
        return "Both Accessibility Service and Display Over Other Apps permissions are required. Enable them above.";
      }
      if (!accessible) {
        return "Accessibility Service permission is required. Tap the button above to enable it.";
      }
      if (!overlay) {
        return "Display Over Other Apps permission is required. Tap the button above to enable it.";
      }
    }

    let createdLock: FocusLock | null = null;
    try {
      const r = await apiFetch("/focus/lock", session.access_token, {
        method: "POST",
        body: JSON.stringify({ apps, duration_minutes }),
      });

      if (r.status === 401) {
        return "Session expired. Please sign out and sign in again.";
      }
      if (r.status === 409) {
        return "A lock is already active. Unlock it first before creating a new one.";
      }
      if (!r.ok) {
        logger.warn("useFocusLock", `createLock API error ${r.status}`);
        return `Server error (${r.status}). Please try again.`;
      }

      const raw = await r.json();
      createdLock = parseLock(raw);
      if (!createdLock) {
        logger.error("useFocusLock", "createLock: invalid response shape", raw);
        return "Unexpected server response. Please try again.";
      }

      // Activate native blocking. If this throws, we roll back the backend lock below.
      await activateNativeLock(apps, createdLock.ends_at);
    } catch (err) {
      logger.error("useFocusLock", "createLock failed", err);

      // Roll back the backend lock so DB state stays consistent with the phone.
      if (createdLock && session?.access_token) {
        try {
          await apiFetch("/focus/lock/active", session.access_token, {
            method: "DELETE",
            body: JSON.stringify({ reason: "native_activation_failed" }),
          });
          logger.info("useFocusLock", "createLock: backend lock rolled back");
        } catch (rollbackErr) {
          logger.error("useFocusLock", "createLock: rollback also failed", rollbackErr);
        }
      }
      return "Could not activate the lock on your device. Please try again.";
    }

    // Success — update UI state and skip the next scheduled poll
    setLock(createdLock);
    prevLockRef.current = createdLock;
    skipNextPollRef.current = true;
    await storage.set("zen_had_active_lock", true);

    const halfwaySecs = Math.floor(createdLock.time_remaining_seconds / 2);
    const appNames = apps.map((a) => a.charAt(0).toUpperCase() + a.slice(1));
    await scheduleHalfwayReminder(appNames, halfwaySecs, formatRemaining(halfwaySecs));

    return null;
  };

  const unlockEarly = async (reason?: string): Promise<boolean> => {
    if (!session?.access_token) return false;
    try {
      const r = await apiFetch("/focus/lock/active", session.access_token, {
        method: "DELETE",
        body: JSON.stringify({ reason: reason ?? null }),
      });
      if (!r.ok) {
        logger.warn("useFocusLock", `unlockEarly API error ${r.status}`);
        return false;
      }
      setLock(null);
      prevLockRef.current = null;
      skipNextPollRef.current = true;
      await cancelAllLockNotifications();
      await deactivateNativeLock();
      await storage.remove("zen_had_active_lock");
      return true;
    } catch (err) {
      logger.error("useFocusLock", "unlockEarly failed", err);
      return false;
    }
  };

  const validateUnlock = async (
    reason: string
  ): Promise<{ approved: boolean; message: string }> => {
    if (!session?.access_token) {
      return { approved: false, message: "Not authenticated." };
    }

    // Enforce max length before sending to the API
    const trimmed = reason.trim().slice(0, 500);

    try {
      const r = await apiFetch(
        "/focus/lock/validate-unlock",
        session.access_token,
        {
          method: "POST",
          body: JSON.stringify({
            reason: trimmed,
            locked_apps: lock?.locked_apps ?? [],
            minutes_elapsed: lock
              ? Math.max(
                  1,
                  Math.floor(
                    (lock.duration_minutes * 60 - lock.time_remaining_seconds) /
                      60
                  )
                )
              : 0,
            duration_minutes: lock?.duration_minutes ?? 0,
          }),
        }
      );

      if (r.ok) return r.json();

      if (r.status === 401) {
        return {
          approved: false,
          message: "Session expired. Please sign in again.",
        };
      }

      logger.warn(
        "useFocusLock",
        `validateUnlock API error ${r.status}`
      );
      return {
        approved: false,
        message: "Unable to reach the monk right now. Try again in a moment.",
      };
    } catch (err) {
      logger.error("useFocusLock", "validateUnlock network error", err);
      return {
        approved: false,
        message: "No connection. Check your network and try again.",
      };
    }
  };

  // Called when AppState changes to background while lock is active
  const notifyBackground = useCallback(async () => {
    if (!lock) return;
    const appNames = lock.locked_apps.map(
      (a) => a.charAt(0).toUpperCase() + a.slice(1)
    );
    await scheduleLockNotification(
      appNames,
      formatRemaining(lock.time_remaining_seconds),
      lock.ends_at
    );
  }, [lock]);

  return {
    lock,
    loading,
    fetchLock,
    createLock,
    unlockEarly,
    validateUnlock,
    notifyBackground,
  };
}
