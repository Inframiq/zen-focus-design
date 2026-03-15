import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from "react";
import { useAuth } from "@/lib/auth-context";
import { useDiscipline, DISCIPLINE_CONFIG, DisciplineMode } from "@/lib/discipline-context";

const STORAGE_KEY = "zen_screen_guard";
const DISTRACTION_KEY = "zen_distraction_count_v1";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

export function incrementDistractionCount() {
  const today = new Date().toISOString().split("T")[0];
  try {
    const raw = localStorage.getItem(DISTRACTION_KEY);
    const stored = raw ? JSON.parse(raw) : null;
    const count = stored?.date === today ? stored.count + 1 : 1;
    localStorage.setItem(DISTRACTION_KEY, JSON.stringify({ date: today, count }));
    window.dispatchEvent(new CustomEvent("zen_distraction_updated"));
  } catch {}
}

export function readDistractionCount(): number {
  const today = new Date().toISOString().split("T")[0];
  try {
    const raw = localStorage.getItem(DISTRACTION_KEY);
    if (!raw) return 0;
    const stored = JSON.parse(raw);
    return stored.date === today ? stored.count : 0;
  } catch { return 0; }
}

/**
 * Build an escalating schedule based on discipline mode.
 * - gentle:   decay 70%, floor 3 min — slow and patient
 * - balanced: decay 62%, floor 2 min — standard
 * - strict:   decay 50%, floor 1 min — aggressive
 */
function buildIntervals(initialMins: number, mode: DisciplineMode): number[] {
  const { decay, floorMins } = DISCIPLINE_CONFIG[mode];
  const result: number[] = [];
  let cur = initialMins;
  while (cur > floorMins) {
    result.push(cur * 60);
    cur = Math.max(floorMins, Math.round(cur * decay));
  }
  // Keep repeating at floor indefinitely
  for (let i = 0; i < 14; i++) result.push(floorMins * 60);
  return result;
}

export interface Nudge {
  message: string;
  suggest_lock: boolean;
  nudge_count: number;
}

interface ScreenTimeState {
  isTracking: boolean;
  activeApp: string;
  elapsedSeconds: number;
  nudgeCount: number;
  intervals: number[]; // seconds, for display
  currentNudge: Nudge | null;
  notifPermission: NotificationPermission;
  startTracking: (appName: string, initialNudgeMins: number) => void;
  stopTracking: () => void;
  dismissNudge: () => void;
}

const ScreenTimeContext = createContext<ScreenTimeState | null>(null);

export function ScreenTimeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { mode: disciplineMode } = useDiscipline();
  const disciplineModeRef = useRef<DisciplineMode>(disciplineMode);
  disciplineModeRef.current = disciplineMode;

  const [isTracking, setIsTracking] = useState(false);
  const [activeApp, setActiveApp] = useState("social media");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [nudgeCount, setNudgeCount] = useState(0);
  const [intervals, setIntervals] = useState<number[]>(buildIntervals(20, disciplineMode));
  const [currentNudge, setCurrentNudge] = useState<Nudge | null>(null);
  const [notifPermission, setNotifPermission] =
    useState<NotificationPermission>("default");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const nudgeCountRef = useRef(0);
  const intervalsRef = useRef<number[]>(intervals);
  const startedAtRef = useRef<number | null>(null);
  const activeAppRef = useRef("social media");

  // Request notification permission on mount
  useEffect(() => {
    if ("Notification" in window) {
      setNotifPermission(Notification.permission);
    }
  }, []);

  // Restore session from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    try {
      const { startedAt: sa, appName, nudgeCount: nc, initialNudgeMins } =
        JSON.parse(saved);
      if (sa && Date.now() - sa < 6 * 60 * 60 * 1000) {
        const ivs = buildIntervals(initialNudgeMins ?? 20, disciplineModeRef.current);
        intervalsRef.current = ivs;
        startedAtRef.current = sa;
        activeAppRef.current = appName ?? "social media";
        nudgeCountRef.current = nc ?? 0;
        setIntervals(ivs);
        setStartedAt(sa);
        setActiveApp(appName ?? "social media");
        setNudgeCount(nc ?? 0);
        setIsTracking(true);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const scheduleNext = useCallback(
    (afterCount: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const ivs = intervalsRef.current;
      const nextSecs = ivs[Math.min(afterCount, ivs.length - 1)];
      timerRef.current = setTimeout(fireNudge, nextSecs * 1000); // eslint-disable-line
    },
    [] // fireNudge defined below — will be stable via ref trick
  );

  // Use a ref so fireNudge can always call scheduleNext without stale closures
  const scheduleNextRef = useRef(scheduleNext);
  scheduleNextRef.current = scheduleNext;

  const fireNudge = useCallback(async () => {
    const token = session?.access_token;
    if (!token) return;

    const count = nudgeCountRef.current + 1;
    nudgeCountRef.current = count;
    setNudgeCount(count);

    const elapsedMins = startedAtRef.current
      ? Math.floor((Date.now() - startedAtRef.current) / 60000)
      : 0;
    const app = activeAppRef.current;

    // Persist updated count
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const obj = JSON.parse(saved);
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...obj, nudgeCount: count })
        );
      }
    } catch {}

    // Fetch AI nudge message
    let nudge: Nudge = {
      message: "You've been scrolling for a while. Is this time well spent?",
      suggest_lock: count >= 2,
      nudge_count: count,
    };
    try {
      const r = await fetch(
        `${API_URL}/ai/nudge?app=${encodeURIComponent(app)}&minutes=${elapsedMins}&count=${count}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (r.ok) nudge = await r.json();
    } catch {}

    // Web Notification (background)
    if ("Notification" in window && Notification.permission === "granted") {
      const body = nudge.suggest_lock
        ? `${nudge.message} — Want to lock ${app}?`
        : nudge.message;
      const notif = new Notification("Zen Focus · Screen Guard", {
        body,
        icon: "/favicon.ico",
        tag: "screen-guard",
        requireInteraction: nudge.suggest_lock,
      });
      notif.onclick = () => { window.focus(); notif.close(); };
    }

    // In-app banner
    setCurrentNudge(nudge);

    // Schedule next
    scheduleNextRef.current(count);
  }, [session]);

  const fireNudgeRef = useRef(fireNudge);
  fireNudgeRef.current = fireNudge;

  // Elapsed ticker
  useEffect(() => {
    if (isTracking && startedAt) {
      elapsedRef.current = setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 1000);
    }
    return () => { if (elapsedRef.current) clearInterval(elapsedRef.current); };
  }, [isTracking, startedAt]);

  // First nudge timer on tracking start
  useEffect(() => {
    if (isTracking && startedAt) {
      const alreadyElapsed = Math.floor((Date.now() - startedAt) / 1000);
      const firstInterval = intervalsRef.current[0];
      const remaining = Math.max(0, firstInterval - alreadyElapsed);
      timerRef.current = setTimeout(() => fireNudgeRef.current(), remaining * 1000);
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [isTracking, startedAt]);

  const startTracking = useCallback(
    (appName: string, initialNudgeMins: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (elapsedRef.current) clearInterval(elapsedRef.current);

      const ivs = buildIntervals(initialNudgeMins, disciplineModeRef.current);
      const now = Date.now();

      intervalsRef.current = ivs;
      startedAtRef.current = now;
      activeAppRef.current = appName;
      nudgeCountRef.current = 0;

      setIntervals(ivs);
      setNudgeCount(0);
      setCurrentNudge(null);
      setStartedAt(now);
      setActiveApp(appName);
      setElapsedSeconds(0);
      setIsTracking(true);

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ startedAt: now, appName, nudgeCount: 0, initialNudgeMins })
      );

      if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().then((p) => setNotifPermission(p));
      }
    },
    []
  );

  const stopTracking = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (elapsedRef.current) clearInterval(elapsedRef.current);
    nudgeCountRef.current = 0;
    startedAtRef.current = null;
    activeAppRef.current = "social media";
    setIsTracking(false);
    setStartedAt(null);
    setElapsedSeconds(0);
    setNudgeCount(0);
    setCurrentNudge(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const dismissNudge = useCallback(() => setCurrentNudge(null), []);

  return (
    <ScreenTimeContext.Provider
      value={{
        isTracking,
        activeApp,
        elapsedSeconds,
        nudgeCount,
        intervals,
        currentNudge,
        notifPermission,
        startTracking,
        stopTracking,
        dismissNudge,
      }}
    >
      {children}
    </ScreenTimeContext.Provider>
  );
}

export function useScreenTime() {
  const ctx = useContext(ScreenTimeContext);
  if (!ctx) throw new Error("useScreenTime must be used inside ScreenTimeProvider");
  return ctx;
}
