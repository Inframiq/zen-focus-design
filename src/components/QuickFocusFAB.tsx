import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Lock } from "lucide-react";
import { useNavigate } from "react-router-dom";

const FOCUS_OPTIONS = [
  { minutes: 10, label: "10 min" },
  { minutes: 25, label: "25 min" },
  { minutes: 45, label: "45 min" },
];

const QuickFocusFAB = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const startSession = (minutes: number) => {
    setOpen(false);
    navigate("/focus", { state: { duration: minutes * 60, title: `${minutes} min focus` } });
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col gap-2 mb-1"
          >
            {/* Lock apps shortcut */}
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => { setOpen(false); navigate("/lock"); }}
              className="flex items-center gap-2.5 rounded-2xl px-5 py-3 text-sm font-semibold font-body shadow-elevated"
              style={{
                background: "linear-gradient(135deg, hsl(15 65% 20%), hsl(25 60% 30%))",
                color: "white",
              }}
            >
              <Lock className="w-3.5 h-3.5" />
              Lock Apps
            </motion.button>

            {/* Focus session options */}
            {FOCUS_OPTIONS.map((opt) => (
              <motion.button
                key={opt.minutes}
                whileTap={{ scale: 0.96 }}
                onClick={() => startSession(opt.minutes)}
                className="rounded-2xl bg-card px-5 py-3 text-sm font-semibold text-foreground shadow-elevated font-body"
              >
                {opt.label}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(!open)}
        className="flex h-14 w-14 items-center justify-center rounded-full gradient-primary shadow-elevated"
      >
        <Zap className="h-6 w-6 text-primary-foreground" fill="currentColor" />
      </motion.button>
      <span className="text-[10px] font-semibold text-muted-foreground tracking-wide">
        Quick Focus
      </span>
    </div>
  );
};

export default QuickFocusFAB;
