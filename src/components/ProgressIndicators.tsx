import { motion } from "framer-motion";
import { Flame } from "lucide-react";

const CircularProgress = ({ value, size = 80 }: { value: number; size?: number }) => {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="hsl(var(--beige-dark))"
        strokeWidth={strokeWidth}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="hsl(var(--primary))"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 }}
      />
    </svg>
  );
};

const ProgressIndicators = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="flex items-center gap-6 px-6 py-4"
    >
      {/* Attention Score */}
      <div className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-card flex-1">
        <div className="relative">
          <CircularProgress value={72} size={56} />
          <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-foreground">
            72
          </span>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-medium">Attention</p>
          <p className="text-sm font-semibold text-foreground">Score</p>
        </div>
      </div>

      {/* Focus Streak */}
      <div className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-card flex-1">
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/20"
        >
          <Flame className="h-7 w-7 text-accent" />
        </motion.div>
        <div>
          <p className="text-xs text-muted-foreground font-medium">Focus</p>
          <p className="text-sm font-semibold text-foreground">7 Days</p>
        </div>
      </div>
    </motion.div>
  );
};

export default ProgressIndicators;
