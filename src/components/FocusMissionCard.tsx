import { motion } from "framer-motion";
import { Play, Clock, Zap, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { LadderTask } from "@/hooks/use-home-stats";

interface FocusMissionCardProps {
  tasks: LadderTask[];
  tasksDoneToday: number;
  ladderCompleteToday: boolean;
}

const FocusMissionCard = ({ tasks, tasksDoneToday, ladderCompleteToday }: FocusMissionCardProps) => {
  const navigate = useNavigate();
  const activeTask = tasks[tasksDoneToday] ?? null;

  const formatDuration = (secs: number) => {
    if (secs < 60) return `${secs} seconds`;
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return s === 0 ? `${m} minute${m > 1 ? "s" : ""}` : `${m}m ${s}s`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.35 }}
      className="mx-6 mb-5 rounded-3xl overflow-hidden shadow-elevated relative"
      style={{
        background: "linear-gradient(135deg, hsl(235 55% 24%) 0%, hsl(248 48% 36%) 55%, hsl(262 42% 44%) 100%)",
      }}
    >
      <div
        className="absolute top-0 right-0 w-48 h-48 pointer-events-none opacity-25"
        style={{
          background: "radial-gradient(circle, hsl(42 70% 60%), transparent 65%)",
          transform: "translate(25%, -35%)",
        }}
      />

      <div className="relative p-6">
        <div className="flex items-center gap-2 mb-3">
          <Zap className="h-3 w-3 text-white/40" />
          <p className="text-[10px] font-medium tracking-widest uppercase text-white/40 font-body">
            Today's Focus Mission
          </p>
        </div>

        {ladderCompleteToday ? (
          <>
            <h2 className="font-display text-[1.6rem] leading-snug text-white mb-2">
              All 5 done!
            </h2>
            <div className="flex items-center gap-2 text-white/45 mb-6">
              <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
              <span className="text-xs font-body text-accent">Day complete — streak continues</span>
            </div>
            <div
              className="w-full flex items-center justify-center gap-3 rounded-2xl py-4 text-sm font-semibold font-body"
              style={{
                background: "rgba(255,255,255,0.08)",
                color: "rgba(255,255,255,0.5)",
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              Come back tomorrow
            </div>
          </>
        ) : activeTask ? (
          <>
            <h2 className="font-display text-[1.6rem] leading-snug text-white mb-2">
              {activeTask.label}
            </h2>
            <div className="flex items-center gap-2 text-white/45 mb-6">
              <Clock className="h-3.5 w-3.5" />
              <span className="text-xs font-body">
                {formatDuration(activeTask.duration)} · Task {tasksDoneToday + 1} of 5
              </span>
            </div>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate("/focus", { state: { duration: activeTask.duration, title: activeTask.label } })}
              className="w-full flex items-center justify-center gap-3 rounded-2xl py-4 text-sm font-semibold font-body"
              style={{
                background: "rgba(255,255,255,0.13)",
                color: "white",
                backdropFilter: "blur(8px)",
                border: "1px solid rgba(255,255,255,0.2)",
              }}
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: "rgba(255,255,255,0.15)", boxShadow: "inset 0 1.5px 0 rgba(255,255,255,0.45), inset 0 -1px 0 rgba(0,0,0,0.1), 0 2px 6px rgba(0,0,0,0.18)" }}>
                <Play className="h-3.5 w-3.5 text-white drop-shadow-sm" fill="white" />
              </div>
              Begin Session
            </motion.button>
          </>
        ) : null}
      </div>
    </motion.div>
  );
};

export default FocusMissionCard;
