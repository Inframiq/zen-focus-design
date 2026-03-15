import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { incrementDistractionCount } from "@/lib/screen-time-context";

const APPS = [
  { id: "Instagram", icon: "📷" },
  { id: "YouTube",   icon: "▶️" },
  { id: "Twitter",   icon: "𝕏"  },
  { id: "TikTok",    icon: "🎵" },
  { id: "Reddit",    icon: "👾" },
  { id: "Facebook",  icon: "📘" },
];

export default function DistractionLogger() {
  const [flashing, setFlashing] = useState<string | null>(null);

  const log = (appId: string) => {
    incrementDistractionCount();
    setFlashing(appId);
    setTimeout(() => setFlashing(null), 600);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.65 }}
      className="mx-6 mb-5 rounded-3xl bg-card shadow-card p-5"
    >
      <p className="text-[10px] font-medium tracking-widest uppercase text-muted-foreground font-body mb-3">
        Opened a social app? Tap it
      </p>

      <div className="flex gap-2 flex-wrap">
        {APPS.map((a) => {
          const active = flashing === a.id;
          return (
            <motion.button
              key={a.id}
              whileTap={{ scale: 0.88 }}
              onClick={() => log(a.id)}
              className="relative flex flex-col items-center gap-1 rounded-2xl px-3 py-2.5 text-xs font-body font-medium transition-colors"
              style={{
                background: active
                  ? "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))"
                  : "hsl(var(--muted))",
                color: active ? "white" : "hsl(var(--muted-foreground))",
                minWidth: "52px",
              }}
            >
              <span className="text-base leading-none">{a.icon}</span>
              <span className="text-[10px]">{a.id}</span>

              <AnimatePresence>
                {active && (
                  <motion.span
                    key="flash"
                    initial={{ opacity: 1, y: 0, scale: 1 }}
                    animate={{ opacity: 0, y: -14, scale: 0.85 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55 }}
                    className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-semibold font-body pointer-events-none"
                    style={{ color: "hsl(235 55% 35%)" }}
                  >
                    +1
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
