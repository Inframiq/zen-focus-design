import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Moon, Smartphone, Frown, Zap, Repeat } from "lucide-react";

const distractions = [
  { id: "boredom", label: "Boredom", icon: <Frown className="w-5 h-5" /> },
  { id: "stress", label: "Stress", icon: <Zap className="w-5 h-5" /> },
  { id: "habit", label: "Habit", icon: <Repeat className="w-5 h-5" /> },
  { id: "social", label: "Social media", icon: <Smartphone className="w-5 h-5" /> },
];

const DailyReflection = () => {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto flex flex-col items-center justify-center px-6">
      <AnimatePresence mode="wait">
        {!selected ? (
          <motion.div
            key="question"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="w-full text-center"
          >
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
              <Moon className="w-6 h-6 text-primary" />
            </div>
            <h1 className="font-display text-2xl text-foreground mb-2">Evening Reflection</h1>
            <p className="text-muted-foreground text-sm font-body mb-8">
              What distracted you most today?
            </p>

            <div className="grid grid-cols-2 gap-3">
              {distractions.map((d) => (
                <motion.button
                  key={d.id}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setSelected(d.id)}
                  className="flex flex-col items-center gap-2 p-5 rounded-2xl bg-card border border-border shadow-card active:shadow-soft transition-shadow"
                >
                  <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
                    {d.icon}
                  </div>
                  <span className="text-sm font-body text-foreground">{d.label}</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="response"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.2 }}
              className="w-16 h-16 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-6"
            >
              <span className="text-3xl">🙏</span>
            </motion.div>
            <h2 className="font-display text-xl text-foreground mb-2">Nice awareness.</h2>
            <p className="text-muted-foreground text-sm font-body">We'll improve tomorrow.</p>

            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              onClick={() => setSelected(null)}
              className="mt-8 text-xs text-muted-foreground font-body underline underline-offset-4"
            >
              Reflect again
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DailyReflection;
