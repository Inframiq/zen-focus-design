import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { AI_TIMEOUT_MS, apiFetch } from "@/lib/api";
import { logger } from "@/lib/logger";
import {
  scheduleLockNotification,
  scheduleHalfwayReminder,
  cancelAllLockNotifications,
  showLockLiftedNotification,
} from "@/lib/notifications";
import { storage, STORAGE_KEYS } from "@/lib/storage";
import { type FocusLock, parseLock, readLockResponse } from "@/lib/lock-status";
import {
  activateNativeLock,
  deactivateNativeLock,
  isAccessibilityEnabled,
  canDrawOverlays,
  isAppBlockingSupported,
} from "@/lib/native-lock";
import { Platform } from "react-native";

function formatRemaining(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m} min`;
  return `${secs}s`;
}

const secondsLeft = (lock: FocusLock) =>
  Math.max(0, Math.floor((new Date(lock.ends_at).getTime() - Date.now()) / 1000));

function useFocusLockState() {
  const { session } = useAuth();
  const [lock, setLock] = useState<FocusLock | null>(null);
  const [loading, setLoading] = useState(true);
  const prevLockRef = useRef<FocusLock | null>(null);
  // Skip the next scheduled poll after a local create/unlock to avoid stale refetch
  const skipNextPollRef = useRef(false);

  const handleLockEnded = useCallback(async () => {
    const ended = prevLockRef.current;
    prevLockRef.current = null; // first, so a second check can't notify again
    setLock(null);
    await storage.remove(STORAGE_KEYS.HAD_ACTIVE_LOCK);
    if (!ended) return;
    await deactivateNativeLock(); // it may have been ended from another device
    await cancelAllLockNotifications();
    await showLockLiftedNotification();
  }, []);

  const endIfExpired = useCallback(async () => {
    const current = prevLockRef.current;
    if (current && secondsLeft(current) === 0) await handleLockEnded();
  }, [handleLockEnded]);

  const fetchLock = useCallback(async () => {
    if (!session?.access_token) {
      setLock(null);
      prevLockRef.current = null;
      setLoading(true); // unknown until someone is signed in and the server has answered
      return;
    }

    if (skipNextPollRef.current) {
      skipNextPollRef.current = false;
      return;
    }

    try {
      const status = await readLockResponse(
        await apiFetch("/focus/lock/active", session.access_token)
      );
      if (status.kind === "locked") {
        setLock(status.lock);
        prevLockRef.current = status.lock;
        await storage.set(STORAGE_KEYS.HAD_ACTIVE_LOCK, true);
      } else if (status.kind === "none") {
        await handleLockEnded();
      } else {
        // An error says nothing about the lock. Keep it until its own end time.
        await endIfExpired();
      }
    } catch (err) {
      logger.warn("useFocusLock", "fetchLock failed", err);
      await endIfExpired(); // offline: keep the last known state
    }
    setLoading(false);
  }, [session, handleLockEnded, endIfExpired]);

  useEffect(() => {
    fetchLock();
    const interval = setInterval(fetchLock, 30_000);
    return () => clearInterval(interval);
  }, [fetchLock]);

  // Re-check as soon as the lock runs out, instead of at the next poll
  useEffect(() => {
    if (!lock) return;
    // At least 5 s, so a phone clock ahead of the server's doesn't cause rapid requests
    const t = setTimeout(fetchLock, Math.max(5, secondsLeft(lock) + 1) * 1000);
    return () => clearTimeout(t);
  }, [lock, fetchLock]);

  // Returns null on success, or an error message string on failure.
  const createLock = async (
    apps: string[],
    duration_minutes: number
  ): Promise<string | null> => {
    if (!session?.access_token) return "You're not signed in. Please sign in and try again.";

    // Never claim a lock this phone can't enforce.
    if (!isAppBlockingSupported()) {
      return Platform.OS === "ios"
        ? "App blocking isn't available on iPhone yet."
        : "App blocking needs the full Zen Focus app. It doesn't work in Expo Go.";
    }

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
    await storage.set(STORAGE_KEYS.HAD_ACTIVE_LOCK, true);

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
      await storage.remove(STORAGE_KEYS.HAD_ACTIVE_LOCK);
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
          timeoutMs: AI_TIMEOUT_MS,
          method: "POST",
          body: JSON.stringify({
            reason: trimmed,
            locked_apps: lock?.locked_apps ?? [],
            minutes_elapsed: lock
              ? Math.max(
                  1,
                  Math.floor(lock.duration_minutes - secondsLeft(lock) / 60)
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
      formatRemaining(secondsLeft(lock)),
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

type FocusLockValue = ReturnType<typeof useFocusLockState>;
const FocusLockContext = createContext<FocusLockValue | null>(null);

/** Holds the one shared lock state, so every screen agrees and polls once. */
export function FocusLockProvider({ children }: { children: React.ReactNode }) {
  return <FocusLockContext.Provider value={useFocusLockState()}>{children}</FocusLockContext.Provider>;
}

export function useFocusLock(): FocusLockValue {
  const value = useContext(FocusLockContext);
  if (!value) throw new Error("useFocusLock needs FocusLockProvider");
  return value;
}
