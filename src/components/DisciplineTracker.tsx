import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Brain, CheckCircle2, Zap } from "lucide-react";
import type { HomeStats } from "@/hooks/use-home-stats";
import { readDistractionCount } from "@/lib/screen-time-context";

function readHabitStatsFromStorage(): { done: number; total: number } {
  try {
    const raw = localStorage.getItem("zen_habits_v1");
    if (!raw) return { done: 0, total: 0 };
    const state = JSON.parse(raw) as { habits: { status?: string; completed?: boolean }[]; lastResetDate: string };
    const today = new Date().toISOString().split("T")[0];
    if (state.lastResetDate !== today) return { done: 0, total: state.habits.length };
    return {
      done: state.habits.filter((h) => (h.status ? h.status === "done" : !!h.completed)).length,
      total: state.habits.length,
    };
  } catch {
    return { done: 0, total: 0 };
  }
}

const DisciplineTracker = ({ stats }: { stats: HomeStats }) => {
  const { focusSessionsToday, dailyFocusGoal } = stats;
  const [localHabits, setLocalHabits] = useState(() => readHabitStatsFromStorage());
  const [distractionCount, setDistractionCount] = useState(() => readDistractionCount());

  useEffect(() => {
    const refresh = () => setLocalHabits(readHabitStatsFromStorage());
    window.addEventListener("zen_habits_updated", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("zen_habits_updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    const refresh = () => setDistractionCount(readDistractionCount());
    window.addEventListener("zen_distraction_updated", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("zen_distraction_updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const habitsDoneToday = localHabits.total > 0 ? localHabits.done : stats.habitsDoneToday;
  const totalHabits = localHabits.total > 0 ? localHabits.total : stats.totalHabits;

  const items = [
    {
      icon: Brain,
      label: "Focus Sessions",
      value: focusSessionsToday,
      total: dailyFocusGoal,
      unit: "",
      isDistraction: false,
    },
    {
      icon: CheckCircle2,
      label: "Habits Done",
      value: habitsDoneToday,
      total: totalHabits || 0,
      unit: "",
      isDistraction: false,
    },
    {
      icon: Zap,
      label: "Distractions",
      value: distractionCount,
      total: null,
      unit: "today",
      isDistraction: true,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.9 }}
      className="mx-6 mb-8 rounded-3xl bg-card shadow-card p-6"
    >
      <p className="text-[10px] font-medium tracking-widest uppercase text-muted-foreground font-body mb-5">
        Daily Discipline
      </p>

      <div className="flex flex-col gap-4">
        {items.map((item, i) => {
          const Icon = item.icon;
          const isComplete = item.total !== null && item.total > 0 && item.value === item.total;
          const pct = item.total ? (item.value / item.total) * 100 : null;

          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1.0 + i * 0.1 }}
              className="flex items-center gap-4"
            >
              <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl transition-all duration-300 ${
                isComplete
                  ? "icon-emboss-accent"
                  : item.isDistraction
                  ? "icon-emboss"
                  : "icon-emboss-primary"
              }`}>
                <Icon className={`h-4.5 w-4.5 drop-shadow-sm ${
                  isComplete ? "text-accent" : item.isDistraction ? "text-muted-foreground" : "text-primary"
                }`} style={{ height: "18px", width: "18px" }} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-foreground font-body">{item.label}</span>
                  <span className={`text-xs font-semibold font-body ${
                    isComplete ? "text-accent" : item.isDistraction ? "text-muted-foreground" : "text-foreground"
                  }`}>
                    {item.total !== null
                      ? `${item.value} / ${item.total}`
                      : `${item.value} ${item.unit}`}
                  </span>
                </div>

                {pct !== null && (
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${isComplete ? "bg-accent" : "bg-primary/60"}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.8, delay: 1.1 + i * 0.1, ease: "easeOut" }}
                    />
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default DisciplineTracker;
