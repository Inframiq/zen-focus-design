import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";

export interface HomeStats {
  attentionScore: number;
  scoreDelta: number;
  streak: number;
  focusSessionsToday: number;
  dailyFocusGoal: number;
  habitsDoneToday: number;
  totalHabits: number;
  currentLevel: number;
}

const DEFAULT: HomeStats = {
  attentionScore: 0,
  scoreDelta: 0,
  streak: 0,
  focusSessionsToday: 0,
  dailyFocusGoal: 4,
  habitsDoneToday: 0,
  totalHabits: 0,
  currentLevel: 1,
};

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

export function useHomeStats() {
  const { session } = useAuth();
  const [stats, setStats] = useState<HomeStats>(DEFAULT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = session?.access_token;
    if (!token) { setLoading(false); return; }

    fetch(`${API_URL}/users/stats`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) {
          setStats({
            attentionScore: data.attention_score ?? 0,
            scoreDelta: data.score_delta ?? 0,
            streak: data.streak ?? 0,
            focusSessionsToday: data.focus_sessions_today ?? 0,
            dailyFocusGoal: data.daily_focus_goal ?? 4,
            habitsDoneToday: data.habits_done_today ?? 0,
            totalHabits: data.total_habits ?? 0,
            currentLevel: data.current_level ?? 1,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [session]);

  return { stats, loading };
}
