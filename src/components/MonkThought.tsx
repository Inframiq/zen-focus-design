import { motion } from "framer-motion";

const MonkThought = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.75 }}
      className="mx-6 mb-5"
    >
      <div
        className="rounded-3xl relative overflow-hidden px-7 py-8"
        style={{
          background: "linear-gradient(145deg, hsl(235 55% 16%) 0%, hsl(248 50% 22%) 50%, hsl(262 45% 26%) 100%)",
        }}
      >
        {/* Warm amber glow — top right */}
        <div
          className="absolute -top-8 -right-8 w-48 h-48 pointer-events-none"
          style={{ background: "radial-gradient(circle, hsl(42 80% 55% / 0.22), transparent 65%)" }}
        />
        {/* Soft indigo glow — bottom left */}
        <div
          className="absolute -bottom-10 -left-8 w-44 h-44 pointer-events-none"
          style={{ background: "radial-gradient(circle, hsl(235 55% 55% / 0.18), transparent 65%)" }}
        />

        {/* Label row */}
        <div className="flex items-center gap-2 mb-5 relative z-10">
          <div className="h-px w-5 bg-white/20" />
          <p className="text-[10px] font-medium tracking-widest uppercase text-white/40 font-body">
            Monk Thought
          </p>
        </div>

        {/* Gold quote mark */}
        <span
          className="absolute top-10 right-7 font-display text-8xl leading-none select-none pointer-events-none opacity-20"
          style={{ color: "hsl(42 75% 62%)" }}
        >
          "
        </span>

        {/* Quote */}
        <p className="font-display text-[1.65rem] leading-snug text-white relative z-10">
          Where attention goes,<br />life follows.
        </p>

        {/* Bottom row */}
        <div className="flex items-center justify-between mt-6 relative z-10">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[10px] text-white/35 font-body tracking-widest uppercase mx-3">
            ~30 sec read
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>
      </div>
    </motion.div>
  );
};

export default MonkThought;
