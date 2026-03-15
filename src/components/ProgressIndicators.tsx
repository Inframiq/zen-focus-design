import { motion } from "framer-motion";
import { Flame, TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { HomeStats } from "@/hooks/use-home-stats";

const CircularProgress = ({ value }: { value: number }) => {
  const size = 96;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  const isHigh = value >= 70;

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={isHigh ? "hsl(42 65% 82%)" : "hsl(var(--beige-dark))"}
          strokeWidth={strokeWidth}
        />
        <motion.circle cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={isHigh ? "hsl(42 65% 52%)" : "hsl(var(--primary))"}
          strokeWidth={strokeWidth} strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: "easeOut", delay: 0.3 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-foreground leading-none">{value}</span>
        <span className="text-[9px] uppercase tracking-wide text-muted-foreground mt-0.5 font-body">score</span>
      </div>
    </div>
  );
};

const ProgressIndicators = ({ stats }: { stats: HomeStats }) => {
  const { attentionScore, scoreDelta, streak } = stats;

  const DeltaIcon = scoreDelta > 0 ? TrendingUp : scoreDelta < 0 ? TrendingDown : Minus;
  const deltaColor = scoreDelta > 0 ? "text-accent" : scoreDelta < 0 ? "text-red-400" : "text-muted-foreground";
  const deltaLabel = scoreDelta > 0
    ? `+${scoreDelta} from yesterday`
    : scoreDelta < 0
    ? `${scoreDelta} from yesterday`
    : "Same as yesterday";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.15 }}
      className="mx-6 mb-5 flex flex-col gap-3"
    >
      {/* Score hero card */}
      <div className="rounded-3xl bg-card shadow-card px-6 py-5 flex items-center gap-5">
        <CircularProgress value={attentionScore} />
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium font-body">
            Attention Score
          </p>
          <div className="flex items-end gap-1 mt-0.5">
            <span className="font-display text-5xl text-foreground leading-none">{attentionScore}</span>
            <span className="text-sm text-muted-foreground mb-1.5 font-body">/ 100</span>
          </div>
          <div className="flex items-center gap-1.5 mt-2">
            <DeltaIcon className={`h-3 w-3 flex-shrink-0 ${deltaColor}`} />
            <span className={`text-xs font-semibold font-body ${deltaColor}`}>{deltaLabel}</span>
          </div>
        </div>
      </div>

      {/* Streak pill */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.5 }}
        className="flex items-center gap-4 rounded-2xl bg-accent/10 border border-accent/20 px-5 py-3.5"
      >
        <motion.div
          animate={streak > 0 ? { scale: [1, 1.15, 1] } : {}}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          className={`flex h-9 w-9 items-center justify-center rounded-full flex-shrink-0 ${streak > 0 ? "icon-emboss-accent" : "icon-emboss"}`}
        >
          <Flame className={`h-5 w-5 drop-shadow-sm ${streak > 0 ? "text-accent" : "text-muted-foreground"}`} />
        </motion.div>
        <div>
          <p className="text-sm font-semibold text-foreground font-body leading-snug">
            {streak > 0 ? `${streak}-day streak` : "Start your streak"}
          </p>
          <p className="text-xs text-muted-foreground font-body">
            {streak > 0 ? "Keep the fire alive" : "Complete a focus session today"}
          </p>
        </div>
        <div className="ml-auto flex gap-1.5">
          {Array.from({ length: 7 }).map((_, i) => (
            <motion.div
              key={i}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.6 + i * 0.07, type: "spring", stiffness: 300 }}
              className={`h-2 w-2 rounded-full ${i < streak ? "bg-accent" : "bg-accent/20"}`}
            />
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default ProgressIndicators;
