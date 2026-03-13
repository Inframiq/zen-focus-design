import { motion } from "framer-motion";
import { Brain, CheckCircle2, Zap } from "lucide-react";
import type { HomeStats } from "@/hooks/use-home-stats";

const DisciplineTracker = ({ stats }: { stats: HomeStats }) => {
  const { focusSessionsToday, dailyFocusGoal, habitsDoneToday, totalHabits } = stats;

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
      value: 0,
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
              <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl ${
                isComplete
                  ? "bg-accent/20"
                  : item.isDistraction
                  ? "bg-muted"
                  : "bg-primary/10"
              }`}>
                <Icon className={`h-4.5 w-4.5 ${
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
