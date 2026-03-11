import { motion } from "framer-motion";
import { Play, Clock } from "lucide-react";

const FocusMissionCard = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.4 }}
      className="mx-6 rounded-3xl gradient-primary p-6 shadow-elevated"
    >
      <p className="text-xs font-medium tracking-widest uppercase text-primary-foreground/60">
        Today's Focus Mission
      </p>
      <h2 className="mt-3 text-xl text-primary-foreground font-display">
        Read today's Monk Reflection
      </h2>
      <div className="mt-2 flex items-center gap-2 text-primary-foreground/70">
        <Clock className="h-4 w-4" />
        <span className="text-sm">Duration: 30 seconds</span>
      </div>

      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-primary-foreground py-4 text-primary font-semibold text-base shadow-soft transition-colors"
      >
        <Play className="h-5 w-5" fill="currentColor" />
        Start Session
      </motion.button>
    </motion.div>
  );
};

export default FocusMissionCard;
