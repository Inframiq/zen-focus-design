import { motion } from "framer-motion";
import { Play, Clock, Zap } from "lucide-react";
import { useNavigate } from "react-router-dom";

const LEVEL_MISSIONS = [
  { level: 1, title: "30-sec focus",          duration: 30,  label: "30 seconds" },
  { level: 2, title: "1-min breathing",        duration: 60,  label: "1 minute"  },
  { level: 3, title: "2-min reading",          duration: 120, label: "2 minutes" },
  { level: 4, title: "3-min sustained focus",  duration: 180, label: "3 minutes" },
  { level: 5, title: "5-min deep reading",     duration: 300, label: "5 minutes" },
];

const FocusMissionCard = ({ currentLevel }: { currentLevel: number }) => {
  const navigate = useNavigate();
  const mission = LEVEL_MISSIONS[Math.min(currentLevel, 5) - 1] ?? LEVEL_MISSIONS[0];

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
          {mission.title}
        </h2>

        <div className="flex items-center gap-2 text-white/45 mb-6">
          <Clock className="h-3.5 w-3.5" />
          <span className="text-xs font-body">{mission.label} · Level {mission.level}</span>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => navigate("/focus", { state: { duration: mission.duration, title: mission.title } })}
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
