import { motion } from "framer-motion";
import { Play, Clock, Zap } from "lucide-react";
import { useNavigate } from "react-router-dom";

const MISSION = {
  title: "Read today's Monk Reflection",
  duration: 30,       // seconds
  level: 3,
};

const FocusMissionCard = () => {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.35 }}
      className="mx-6 mb-5 rounded-3xl overflow-hidden shadow-elevated relative"
      style={{
        background: "linear-gradient(135deg, hsl(235 55% 24%) 0%, hsl(248 48% 36%) 55%, hsl(262 42% 44%) 100%)",
      }}
    >
      {/* Ambient glow */}
      <div
        className="absolute top-0 right-0 w-48 h-48 pointer-events-none opacity-25"
        style={{
          background: "radial-gradient(circle, hsl(42 70% 60%), transparent 65%)",
          transform: "translate(25%, -35%)",
        }}
      />

      <div className="relative p-6">
        <div className="flex items-center gap-2 mb-3">
          <Zap className="h-3 w-3 text-white/40" />
          <p className="text-[10px] font-medium tracking-widest uppercase text-white/40 font-body">
            Today's Focus Mission
          </p>
        </div>

        <h2 className="font-display text-[1.6rem] leading-snug text-white mb-2">
          Read today's<br />Monk Reflection
        </h2>

        <div className="flex items-center gap-2 text-white/45 mb-6">
          <Clock className="h-3.5 w-3.5" />
          <span className="text-xs font-body">30 seconds · Level 3</span>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => navigate("/focus", { state: { duration: MISSION.duration, title: MISSION.title } })}
          className="w-full flex items-center justify-center gap-3 rounded-2xl py-4 text-sm font-semibold font-body"
          style={{
            background: "rgba(255,255,255,0.13)",
            color: "white",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,255,255,0.2)",
          }}
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
            <Play className="h-3.5 w-3.5 text-white" fill="white" />
          </div>
          Begin Session
        </motion.button>
      </div>
    </motion.div>
  );
};

export default FocusMissionCard;
