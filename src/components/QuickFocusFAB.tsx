import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap } from "lucide-react";

const options = [
  { minutes: 10, label: "10 min" },
  { minutes: 25, label: "25 min" },
  { minutes: 45, label: "45 min" },
];

const QuickFocusFAB = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col gap-2 mb-2"
          >
            {options.map((opt) => (
              <motion.button
                key={opt.minutes}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="rounded-2xl bg-card px-5 py-3 text-sm font-semibold text-foreground shadow-elevated"
              >
                {opt.label}
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.05 }}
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
