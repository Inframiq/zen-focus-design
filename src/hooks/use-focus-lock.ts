import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/lib/auth-context";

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

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

// ── Service Worker helpers ────────────────────────────────────────────────────

async function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js");
  } catch {}
}

async function postToSW(data: object) {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    reg.active?.postMessage(data);
  } catch {}
}

function formatRemaining(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m} min`;
  return `${secs}s`;
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useFocusLock() {
  const { session } = useAuth();
  const [lock, setLock] = useState<FocusLock | null>(null);
  const [loading, setLoading] = useState(true);
  const reminderRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevLockRef = useRef<FocusLock | null>(null);

  const authHeaders = useCallback(
    () => ({
      Authorization: `Bearer ${session?.access_token ?? ""}`,
      "Content-Type": "application/json",
    }),
    [session]
  );

  // Register SW once
  useEffect(() => { registerSW(); }, []);

  // Listen for SW → page navigation messages
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type === "NAVIGATE_TO_LOCK") {
        window.location.href = "/lock";
      }
    };
    navigator.serviceWorker.addEventListener("message", handler);
    return () => navigator.serviceWorker.removeEventListener("message", handler);
  }, []);

  const fetchLock = useCallback(async () => {
    if (!session?.access_token) { setLoading(false); return; }
    try {
      const r = await fetch(`${API_URL}/focus/lock/active`, {
        headers: authHeaders(),
      });
      const data = r.ok ? await r.json() : null;
      setLock(data);

      // If lock just disappeared (expired) notify SW to clear
      if (!data && prevLockRef.current) {
        postToSW({ type: "LOCK_CLEARED" });
      }
      prevLockRef.current = data;
    } catch {
      setLock(null);
    }
    setLoading(false);
  }, [session, authHeaders]);

  // Schedule periodic in-app reminder notifications
  const scheduleReminder = useCallback((activeLock: FocusLock) => {
    if (reminderRef.current) clearTimeout(reminderRef.current);
    const halfwayMs = (activeLock.time_remaining_seconds / 2) * 1000;
    if (halfwayMs < 60_000) return; // don't bother if < 1 min left
    reminderRef.current = setTimeout(() => {
      postToSW({
        type: "LOCK_REMINDER",
        apps: activeLock.locked_apps,
        remaining: formatRemaining(activeLock.time_remaining_seconds / 2),
        endsAt: activeLock.ends_at,
      });
    }, halfwayMs);
  }, []);

  useEffect(() => {
    fetchLock();
    const interval = setInterval(fetchLock, 30_000);
    return () => {
      clearInterval(interval);
      if (reminderRef.current) clearTimeout(reminderRef.current);
    };
  }, [fetchLock]);

  // Schedule halfway reminder when lock changes
  useEffect(() => {
    if (lock) scheduleReminder(lock);
  }, [lock, scheduleReminder]);

  const createLock = async (
    apps: string[],
    duration_minutes: number
  ): Promise<boolean> => {
    try {
      const r = await fetch(`${API_URL}/focus/lock`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ apps, duration_minutes }),
      });
      if (r.ok) {
        const data: FocusLock = await r.json();
        setLock(data);
        prevLockRef.current = data;

        // Ask for notification permission, then schedule halfway reminder
        if ("Notification" in window && Notification.permission === "default") {
          await Notification.requestPermission();
        }
        scheduleReminder(data);
        return true;
      }
    } catch {}
    return false;
  };

  const unlockEarly = async (reason?: string): Promise<boolean> => {
    try {
      const r = await fetch(`${API_URL}/focus/lock/active`, {
        method: "DELETE",
        headers: authHeaders(),
        body: JSON.stringify({ reason: reason ?? null }),
      });
      if (r.ok) {
        setLock(null);
        prevLockRef.current = null;
        if (reminderRef.current) clearTimeout(reminderRef.current);
        postToSW({ type: "LOCK_CLEARED" });
        return true;
      }
    } catch {}
    return false;
  };

  const validateUnlock = async (
    reason: string
  ): Promise<{ approved: boolean; message: string }> => {
    try {
      const r = await fetch(`${API_URL}/focus/lock/validate-unlock`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          reason,
          locked_apps: lock?.locked_apps ?? [],
          minutes_elapsed: lock
            ? Math.max(
                1,
                Math.floor(
                  (lock.duration_minutes * 60 - lock.time_remaining_seconds) / 60
                )
              )
            : 0,
          duration_minutes: lock?.duration_minutes ?? 0,
        }),
      });
      if (r.ok) return r.json();
    } catch {}
    return {
      approved: false,
      message: "Stay with the lock a little longer.",
    };
  };

  // Called by AppSwitchGuard when user leaves the app tab
  const notifySwitchAway = useCallback(() => {
    if (!lock) return;
    postToSW({
      type: "LOCK_SWITCH_NOTIFY",
      apps: lock.locked_apps,
      remaining: formatRemaining(lock.time_remaining_seconds),
      endsAt: lock.ends_at,
    });
  }, [lock]);

  return {
    lock,
    loading,
    fetchLock,
    createLock,
    unlockEarly,
    validateUnlock,
    notifySwitchAway,
  };
}
