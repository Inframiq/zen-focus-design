import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import {
  scheduleLockNotification,
  scheduleHalfwayReminder,
  cancelAllLockNotifications,
  showLockLiftedNotification,
} from "@/lib/notifications";
import { storage } from "@/lib/storage";
import { activateNativeLock, deactivateNativeLock } from "@/lib/native-lock";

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

  const fetchLock = useCallback(async () => {
    if (!session?.access_token) {
      setLoading(false);
      return;
    }
    try {
      const r = await apiFetch("/focus/lock/active", session.access_token);
      const data = r.ok ? await r.json() : null;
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
    } catch {
      setLock(null);
    }
    setLoading(false);
  }, [session]);

  useEffect(() => {
    fetchLock();
    const interval = setInterval(fetchLock, 30_000);
    return () => clearInterval(interval);
  }, [fetchLock]);

  const createLock = async (apps: string[], duration_minutes: number): Promise<boolean> => {
    if (!session?.access_token) return false;
    try {
      const r = await apiFetch("/focus/lock", session.access_token, {
        method: "POST",
        body: JSON.stringify({ apps, duration_minutes }),
      });
      if (r.ok) {
        const data: FocusLock = await r.json();
        setLock(data);
        prevLockRef.current = data;
        await storage.set("zen_had_active_lock", true);

        // Activate native blocking (Android AccessibilityService / iOS FamilyControls)
        await activateNativeLock(apps, data.ends_at);

        // Schedule halfway reminder notification
        const halfwaySecs = Math.floor(data.time_remaining_seconds / 2);
        const appNames = apps.map((a) => a.charAt(0).toUpperCase() + a.slice(1));
        await scheduleHalfwayReminder(appNames, halfwaySecs, formatRemaining(halfwaySecs));
        return true;
      }
    } catch {}
    return false;
  };

  const unlockEarly = async (reason?: string): Promise<boolean> => {
    if (!session?.access_token) return false;
    try {
      const r = await apiFetch("/focus/lock/active", session.access_token, {
        method: "DELETE",
        body: JSON.stringify({ reason: reason ?? null }),
      });
      if (r.ok) {
        setLock(null);
        prevLockRef.current = null;
        await cancelAllLockNotifications();
        await deactivateNativeLock();
        await storage.remove("zen_had_active_lock");
        return true;
      }
    } catch {}
    return false;
  };

  const validateUnlock = async (
    reason: string
  ): Promise<{ approved: boolean; message: string }> => {
    if (!session?.access_token)
      return { approved: false, message: "Not authenticated." };
    try {
      const r = await apiFetch("/focus/lock/validate-unlock", session.access_token, {
        method: "POST",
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
    return { approved: false, message: "Stay with the lock a little longer." };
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

  return { lock, loading, fetchLock, createLock, unlockEarly, validateUnlock, notifyBackground };
}
