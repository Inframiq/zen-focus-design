import { motion } from "framer-motion";
import { ChevronUp } from "lucide-react";

const levels = [
  { level: 5, label: "5 min deep reading", unlocked: false },
  { level: 4, label: "3 min sustained focus", unlocked: false },
  { level: 3, label: "2 min reading", unlocked: false, current: true },
  { level: 2, label: "1 min breathing", unlocked: true },
  { level: 1, label: "30 sec focus", unlocked: true },
];

const AttentionLadder = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.6 }}
      className="mx-6 mt-6 rounded-3xl bg-card p-6 shadow-card"
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs font-medium tracking-widest uppercase text-muted-foreground">
            Attention Ladder
          </p>
          <p className="text-lg font-display text-foreground mt-1">Level 3</p>
        </div>
        <div className="flex items-center gap-1 text-accent text-xs font-semibold">
          <ChevronUp className="h-4 w-4" />
          Next: 2 min reading
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {levels.map((l, i) => (
          <motion.div
            key={l.level}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.7 + i * 0.08 }}
            className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm transition-colors ${
              l.current
                ? "gradient-primary text-primary-foreground font-semibold"
                : l.unlocked
                ? "bg-muted text-foreground"
                : "bg-muted/50 text-muted-foreground"
            }`}
          >
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
              l.current
                ? "bg-primary-foreground text-primary"
                : l.unlocked
                ? "bg-accent/30 text-accent-foreground"
                : "bg-border text-muted-foreground"
            }`}>
              {l.level}
            </span>
            <span>{l.label}</span>
            {l.unlocked && !l.current && (
              <span className="ml-auto text-accent text-xs">✓</span>
            )}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};

export default AttentionLadder;
