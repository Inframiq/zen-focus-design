import { motion } from "framer-motion";
import { Lock, Check } from "lucide-react";
import { LadderTask } from "@/hooks/use-home-stats";

interface AttentionLadderProps {
  tasks: LadderTask[];
  tasksDoneToday: number;
  streak: number;
}

const AttentionLadder = ({ tasks, tasksDoneToday, streak }: AttentionLadderProps) => {
  const nextTask = tasks[tasksDoneToday] ?? null;
  const allDone = tasksDoneToday >= tasks.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.55 }}
      className="mx-6 mb-5 rounded-3xl bg-card shadow-card p-6"
    >
      {/* Header */}
      <div className="flex items-end justify-between mb-5">
        <div>
          <p className="text-[10px] font-medium tracking-widest uppercase text-muted-foreground font-body">
            Attention Ladder
          </p>
          <p className="font-display text-2xl text-foreground mt-0.5">
            {allDone ? "All Done!" : `Task ${tasksDoneToday + 1} of ${tasks.length}`}
          </p>
        </div>
        <div className="text-right">
          {allDone ? (
            <p className="text-xs font-semibold text-accent font-body">Day complete ✦</p>
          ) : nextTask ? (
            <>
              <p className="text-[10px] text-muted-foreground font-body uppercase tracking-wide">Next up</p>
              <p className="text-xs font-semibold text-accent font-body">{nextTask.label}</p>
            </>
          ) : null}
          {streak > 0 && (
            <p className="text-[10px] text-muted-foreground font-body mt-1">{streak} day streak</p>
          )}
        </div>
      </div>

      {/* Progress strip */}
      <div className="flex gap-1 mb-5">
        {tasks.map((t, i) => (
          <motion.div
            key={t.level}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.6 + i * 0.07, duration: 0.4 }}
            className={`flex-1 h-1.5 rounded-full origin-left ${
              i < tasksDoneToday
                ? "bg-primary/35"
                : i === tasksDoneToday
                ? "bg-accent"
                : "bg-border"
            }`}
          />
        ))}
      </div>

      {/* Task rows — reversed so highest is on top */}
      <div className="flex flex-col gap-2">
        {[...tasks].reverse().map((task, i) => {
          const taskIndex = tasks.length - 1 - i;
          const isDone = taskIndex < tasksDoneToday;
          const isActive = taskIndex === tasksDoneToday;

          return (
            <motion.div
              key={task.level}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.65 + i * 0.07 }}
              className={`flex items-center gap-3.5 rounded-2xl px-4 py-3 ${
                isActive ? "" : isDone ? "bg-muted/60" : "bg-muted/30"
              }`}
              style={isActive ? {
                background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
              } : undefined}
            >
              <div className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                isActive
                  ? "bg-white/20 text-white"
                  : isDone
                  ? "bg-accent/25 text-accent-foreground"
                  : "bg-border/60 text-muted-foreground"
              }`}>
                {isDone
                  ? <Check className="h-3.5 w-3.5 text-accent" />
                  : !isActive
                  ? <Lock className="h-3 w-3" />
                  : <span>{task.level}</span>}
              </div>

              <div className="flex-1 min-w-0">
                <span className={`text-sm font-body ${
                  isActive ? "text-white font-semibold" : isDone ? "text-foreground" : "text-muted-foreground"
                }`}>
                  {task.label}
                </span>
              </div>

              {isActive && (
                <span className="text-[10px] font-semibold uppercase tracking-wide text-white/55 font-body">
                  Active
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default AttentionLadder;
