import { useCallback, useRef, useState, useEffect } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { localDateStr } from "@/lib/dates";
import { getDistractionCount } from "@/lib/native-lock";
import { storage, STORAGE_KEYS } from "@/lib/storage";

export interface LadderTask {
  level: number;
  duration: number;
  label: string;
}

export interface HomeStats {
  attentionScore: number;
  scoreDelta: number;
  /** False when there is no score for yesterday to compare with */
  hasYesterday?: boolean;
  streak: number;
  weeklyFocusMinutes: number;
  focusSessionsToday: number;
  focusMinutesToday: number;
  dailyFocusGoalHours: number;
  habitsDoneToday: number;
  totalHabits: number;
  currentLevel: number;
  ladderTasks: LadderTask[];
  tasksDoneToday: number;
  ladderCompleteToday: boolean;
}

const DEFAULT: HomeStats = {
  attentionScore: 0,
  scoreDelta: 0,
  streak: 0,
  weeklyFocusMinutes: 0,
  focusSessionsToday: 0,
  focusMinutesToday: 0,
  dailyFocusGoalHours: 2,
  habitsDoneToday: 0,
  totalHabits: 0,
  currentLevel: 1,
  ladderTasks: [
    { level: 1, duration: 30,  label: "30 sec breathing warmup" },
    { level: 2, duration: 60,  label: "1 min light focus" },
    { level: 3, duration: 120, label: "2 min reading" },
    { level: 4, duration: 180, label: "3 min sustained focus" },
    { level: 5, duration: 300, label: "5 min deep focus" },
  ],
  tasksDoneToday: 0,
  ladderCompleteToday: false,
};

type ServerStats = Omit<HomeStats, "habitsDoneToday" | "totalHabits" | "ladderTasks" | "tasksDoneToday" | "ladderCompleteToday">;

/** The last values from the server, to show until it answers. Yesterday's daily numbers start again at 0. */
export function lastKnownStats(saved: { date: string; stats: ServerStats } | null, today: string): Partial<ServerStats> {
  if (!saved) return {};
  if (saved.date === today) return saved.stats;
  return { ...saved.stats, attentionScore: 0, scoreDelta: 0, focusSessionsToday: 0, focusMinutesToday: 0 };
}

export function useHomeStats() {
  const { session } = useAuth();
  const [stats, setStats] = useState<HomeStats>(DEFAULT);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => setRefreshKey((k) => k + 1), []);

  // App opens are counted while this app is in the background, and the day may have changed
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") refetch(); });
    return () => sub.remove();
  }, [refetch]);

  const answered = useRef(false);
  useEffect(() => {
    storage.get<{ date: string; stats: ServerStats }>(STORAGE_KEYS.HOME_STATS).then((saved) => {
      if (!answered.current) setStats((prev) => ({ ...prev, ...lastKnownStats(saved, localDateStr()) }));
    });
  }, []);

  useEffect(() => {
    const today = localDateStr();

    // Read ladder progress from local storage (resets automatically on a new day)
    storage.get<{ date: string; count: number }>(STORAGE_KEYS.LADDER_PROGRESS).then((saved) => {
      const count = saved?.date === today ? saved.count : 0;
      setStats((prev) => ({
        ...prev,
        tasksDoneToday: count,
        ladderCompleteToday: count >= prev.ladderTasks.length,
      }));
    });

    const token = session?.access_token;
    if (!token) { setLoading(false); return; }
    // Report app opens first, so the score that comes back includes them
    getDistractionCount()
      .then((count) => apiFetch("/progress/distractions", token, { method: "PUT", body: JSON.stringify({ count }) }))
      .catch(() => {})
      .then(() => apiFetch("/progress/summary", token))
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) {
          answered.current = true;
          const fresh: ServerStats = {
            attentionScore:       data.today_score             ?? 0,
            scoreDelta:           data.score_delta              ?? 0,
            hasYesterday:         data.has_yesterday            ?? true,
            streak:               data.current_streak           ?? 0,
            weeklyFocusMinutes:   data.weekly_focus_minutes     ?? 0,
            focusSessionsToday:   data.focus_sessions_today     ?? 0,
            focusMinutesToday:    data.focus_minutes_today      ?? 0,
            dailyFocusGoalHours:  data.daily_focus_goal_hours   ?? 2,
            currentLevel:         data.current_level?.level     ?? 1,
          };
          setStats((prev) => ({ ...prev, ...fresh }));
          storage.set(STORAGE_KEYS.HOME_STATS, { date: today, stats: fresh });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [session, refreshKey]);

  return { stats, loading, refetch };
}
