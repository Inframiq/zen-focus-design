import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

const MonkThought = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.8 }}
      className="mx-6 mt-6 rounded-3xl bg-card p-6 shadow-card text-center"
    >
      <Sparkles className="h-5 w-5 text-accent mx-auto mb-3" />
      <p className="text-xs font-medium tracking-widest uppercase text-muted-foreground mb-3">
        Monk Thought
      </p>
      <p className="text-lg font-display text-foreground leading-relaxed italic">
        "Where attention goes, life follows."
      </p>
      <p className="text-xs text-muted-foreground mt-3">~30 sec read</p>
    </motion.div>
  );
};

export default MonkThought;
