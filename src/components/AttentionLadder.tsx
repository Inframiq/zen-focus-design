import { motion } from "framer-motion";
import { Lock, Check } from "lucide-react";

const LEVELS = [
  { level: 5, label: "5 min deep reading"    },
  { level: 4, label: "3 min sustained focus" },
  { level: 3, label: "2 min reading"         },
  { level: 2, label: "1 min breathing"       },
  { level: 1, label: "30 sec focus"          },
];

const AttentionLadder = ({ currentLevel }: { currentLevel: number }) => {
  const levels = LEVELS.map((l) => ({
    ...l,
    current:  l.level === currentLevel,
    unlocked: l.level < currentLevel,
  }));

  const nextLevel = LEVELS.find((l) => l.level === currentLevel + 1);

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
          <p className="font-display text-2xl text-foreground mt-0.5">Level {currentLevel}</p>
        </div>
        {nextLevel && (
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground font-body uppercase tracking-wide">Next up</p>
            <p className="text-xs font-semibold text-accent font-body">{nextLevel.label}</p>
          </div>
        )}
      </div>

      {/* Progress strip */}
      <div className="flex gap-1 mb-5">
        {levels.slice().reverse().map((l) => (
          <motion.div
            key={l.level}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.6 + (l.level - 1) * 0.07, duration: 0.4 }}
            className={`flex-1 h-1.5 rounded-full origin-left ${
              l.current ? "bg-accent" : l.unlocked ? "bg-primary/35" : "bg-border"
            }`}
          />
        ))}
      </div>

      {/* Level rows */}
      <div className="flex flex-col gap-2">
        {levels.map((l, i) => (
          <motion.div
            key={l.level}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.65 + i * 0.07 }}
            className={`flex items-center gap-3.5 rounded-2xl px-4 py-3 ${
              l.current ? "" : l.unlocked ? "bg-muted/60" : "bg-muted/30"
            }`}
            style={l.current ? {
              background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
            } : undefined}
          >
            <div className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${
              l.current
                ? "bg-white/20 text-white"
                : l.unlocked
                ? "bg-accent/25 text-accent-foreground"
                : "bg-border/60 text-muted-foreground"
            }`}>
              {!l.unlocked && !l.current
                ? <Lock className="h-3 w-3" />
                : l.unlocked && !l.current
                ? <Check className="h-3.5 w-3.5 text-accent" />
                : <span>{l.level}</span>}
            </div>

            <span className={`text-sm font-body ${
              l.current ? "text-white font-semibold" : l.unlocked ? "text-foreground" : "text-muted-foreground"
            }`}>
              {l.label}
            </span>

            {l.current && (
              <span className="ml-auto text-[10px] font-semibold uppercase tracking-wide text-white/55 font-body">
                Active
              </span>
            )}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};

export default AttentionLadder;
