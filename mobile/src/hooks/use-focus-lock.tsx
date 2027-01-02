import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { appName } from "@/lib/app-names";
import { useAuth } from "@/lib/auth-context";
import { AI_TIMEOUT_MS, WAKE_TIMEOUT_MS, apiFetch } from "@/lib/api";
import { logger } from "@/lib/logger";
import {
  scheduleLockNotification,
  scheduleHalfwayReminder,
  cancelAllLockNotifications,
  showLockLiftedNotification,
} from "@/lib/notifications";
import { storage, STORAGE_KEYS } from "@/lib/storage";
import { type FocusLock, MAX_REASON, type UnlockAnswer, parseLock, readLockResponse } from "@/lib/lock-status";
import {
  activateNativeLock,
  deactivateNativeLock,
  isAccessibilityEnabled,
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
  // Goes up with each lock made or ended here, so an answer asked for earlier is ignored
  const changeRef = useRef(0);
  // Set while a new lock is on its way to the server. The phone is already blocking by then.
  const creatingRef = useRef<Promise<string | null> | null>(null);
  // The lock this phone is enforcing: an id, null for none, undefined if not known yet
  const enforcedRef = useRef<string | null | undefined>(undefined);

  const handleLockEnded = useCallback(async () => {
    const ended = prevLockRef.current;
    prevLockRef.current = null; // first, so a second check can't notify again
    setLock(null);
    await storage.remove(STORAGE_KEYS.HAD_ACTIVE_LOCK);
    // It may have been ended elsewhere, or belong to whoever was signed in before
    if (enforcedRef.current !== null) {
      enforcedRef.current = null;
      await deactivateNativeLock();
    }
    if (!ended) return;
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
      enforcedRef.current = undefined;
      setLoading(true); // unknown until someone is signed in and the server has answered
      return;
    }

    if (creatingRef.current) return; // the server doesn't know about the new lock yet
    const asked = changeRef.current;
    try {
      const status = await readLockResponse(
        await apiFetch("/focus/lock/active", session.access_token)
      );
      if (asked !== changeRef.current) return;
      if (status.kind === "locked") {
        // A lock's end never changes, so keep the same object: screens aren't redrawn at every poll
        const next = prevLockRef.current?.id === status.lock.id ? prevLockRef.current : status.lock;
        setLock(next);
        prevLockRef.current = next;
        // After a reinstall, or if locked from another phone, this one isn't blocking yet
        if (enforcedRef.current !== next.id && isAppBlockingSupported()) {
          await activateNativeLock(next.locked_apps, next.ends_at);
          enforcedRef.current = next.id;
        }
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
  const createLock = (apps: string[], duration_minutes: number): Promise<string | null> => {
    if (creatingRef.current) return creatingRef.current;
    const creating = startLock(apps, duration_minutes).finally(() => {
      creatingRef.current = null;
    });
    creatingRef.current = creating;
    return creating;
  };

  const undoLocalLock = async () => {
    changeRef.current++;
    enforcedRef.current = null;
    prevLockRef.current = null;
    setLock(null);
    await deactivateNativeLock().catch((err) =>
      logger.error("useFocusLock", "could not undo the local lock", err)
    );
  };

  const startLock = async (
    apps: string[],
    duration_minutes: number
  ): Promise<string | null> => {
    if (!session?.access_token) return "You're not signed in. Please sign in and try again.";

    // Never claim a lock this phone can't enforce.
    if (!isAppBlockingSupported()) {
      return Platform.OS === "ios"
        ? "App blocking isn't available on iPhone yet."
        : "App blocking needs the full Zen Monk app. It doesn't work in Expo Go.";
    }

    // Pre-check native permissions before touching the backend.
    if (Platform.OS === "android") {
      if (!(await isAccessibilityEnabled())) {
        return "Accessibility Service permission is required. Tap the button above to enable it.";
      }
    }

    let createdLock: FocusLock | null = null;
    changeRef.current++;

    // Block on this phone first, so the lock starts at once however slow the server is
    const startedAt = Date.now();
    const pending: FocusLock = {
      id: "pending",
      locked_apps: apps,
      duration_minutes,
      started_at: new Date(startedAt).toISOString(),
      ends_at: new Date(startedAt + duration_minutes * 60_000).toISOString(),
      is_active: true,
      time_remaining_seconds: duration_minutes * 60,
      unlocked_early: false,
      unlock_reason: null,
    };
    try {
      await activateNativeLock(apps, pending.ends_at);
    } catch (err) {
      logger.error("useFocusLock", "createLock: native lock failed", err);
      return "Could not activate the lock on your device. Please try again.";
    }
    enforcedRef.current = pending.id;
    prevLockRef.current = pending;
    setLock(pending);

    let r: Response;
    try {
      r = await apiFetch("/focus/lock", session.access_token, {
        timeoutMs: WAKE_TIMEOUT_MS,
        method: "POST",
        body: JSON.stringify({ apps, duration_minutes }),
      });
    } catch (err) {
      logger.warn("useFocusLock", "createLock: no answer from the server", err);
      await undoLocalLock();
      return "Couldn't reach the server. Check your connection and try again.";
    }

    try {
      if (!r.ok) await undoLocalLock();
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
        await undoLocalLock();
        return "Unexpected server response. Please try again.";
      }

      // Now use the server's end time. If this throws, we roll back the backend lock below.
      changeRef.current++;
      await activateNativeLock(apps, createdLock.ends_at);
      enforcedRef.current = createdLock.id;
    } catch (err) {
      logger.error("useFocusLock", "createLock failed", err);
      await undoLocalLock();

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

    // Success — update UI state
    setLock(createdLock);
    prevLockRef.current = createdLock;
    await storage.set(STORAGE_KEYS.HAD_ACTIVE_LOCK, true);

    const halfwaySecs = Math.floor(createdLock.time_remaining_seconds / 2);
    const appNames = apps.map(appName);
    await scheduleHalfwayReminder(appNames, halfwaySecs, formatRemaining(halfwaySecs));

    return null;
  };

  const unlockEarly = async (reason?: string): Promise<boolean> => {
    if (!session?.access_token) return false;
    await creatingRef.current; // the server can't end a lock it hasn't heard of
    changeRef.current++;
    try {
      const r = await apiFetch("/focus/lock/active", session.access_token, {
        method: "DELETE",
        body: JSON.stringify({ reason: reason?.trim().slice(0, MAX_REASON) ?? null }),
      });
      if (!r.ok && r.status !== 404) { // 404: it has already ended
        logger.warn("useFocusLock", `unlockEarly API error ${r.status}`);
        return false;
      }
      setLock(null);
      prevLockRef.current = null;
      changeRef.current++;
      enforcedRef.current = null;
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
  ): Promise<UnlockAnswer> => {
    if (!session?.access_token) {
      return { approved: false, failed: true, message: "You're not signed in. Please sign in and try again." };
    }

    // Enforce max length before sending to the API
    const trimmed = reason.trim().slice(0, MAX_REASON);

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
          failed: true,
          message: "Session expired. Please sign in again.",
        };
      }

      logger.warn(
        "useFocusLock",
        `validateUnlock API error ${r.status}`
      );
      return {
        approved: false,
        failed: true,
        message: "Unable to reach the monk right now. Try again in a moment.",
      };
    } catch (err) {
      logger.error("useFocusLock", "validateUnlock network error", err);
      return {
        approved: false,
        failed: true,
        message: "No connection. Check your network and try again.",
      };
    }
  };

  // Called when AppState changes to background while lock is active
  const notifyBackground = useCallback(async () => {
    if (!lock) return;
    const appNames = lock.locked_apps.map(appName);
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
