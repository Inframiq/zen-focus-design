import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Lock, Zap, Check } from "lucide-react";
import { useScreenTime } from "@/lib/screen-time-context";
import { useFocusLock } from "@/hooks/use-focus-lock";

const APP_IDS: Record<string, string> = {
  Instagram: "instagram",
  YouTube: "youtube",
  Twitter: "twitter",
  TikTok: "tiktok",
  Reddit: "reddit",
  Facebook: "facebook",
  Snapchat: "snapchat",
  LinkedIn: "linkedin",
};

const LOCK_DURATIONS = [
  { minutes: 30, label: "30 min" },
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
];

export default function NudgeBanner() {
  const { currentNudge, nudgeCount, activeApps, dismissNudge, stopTracking } =
    useScreenTime();
  const activeAppLabel = activeApps.length === 1 ? activeApps[0] : `${activeApps.length} apps`;
  const { createLock } = useFocusLock();

  const [pickingDuration, setPickingDuration] = useState(false);
  const [locking, setLocking] = useState(false);
  const [locked, setLocked] = useState(false);

  // Reset sub-state when a new nudge arrives
  const handleDismiss = () => {
    setPickingDuration(false);
    setLocking(false);
    setLocked(false);
    dismissNudge();
  };

  const handleLockPress = () => setPickingDuration(true);

  const handleLockConfirm = async (minutes: number) => {
    setLocking(true);
    const appIds = activeApps.map((a) => APP_IDS[a] ?? a.toLowerCase());
    await createLock(appIds, minutes);
    setLocking(false);
    setLocked(true);
    stopTracking();
    setTimeout(handleDismiss, 1800);
  };

  // Urgency colour
  const bg =
    nudgeCount >= 4
      ? "linear-gradient(135deg, hsl(15 70% 18%), hsl(25 62% 28%))"
      : nudgeCount >= 2
      ? "linear-gradient(135deg, hsl(235 55% 22%), hsl(248 48% 36%))"
      : "linear-gradient(135deg, hsl(235 40% 20%), hsl(248 38% 32%))";

  const shadow =
    nudgeCount >= 4
      ? "0 8px 32px -8px hsl(15 70% 20% / 0.6)"
      : "0 8px 32px -8px hsl(235 52% 28% / 0.5)";

  return (
    <AnimatePresence>
      {currentNudge && (
        <motion.div
          key={nudgeCount}
          initial={{ opacity: 0, y: -80 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -80 }}
          transition={{ type: "spring", damping: 22, stiffness: 300 }}
          className="fixed top-0 left-0 right-0 z-[60] max-w-md mx-auto px-4 pt-4"
        >
          <div
            className="rounded-3xl overflow-hidden"
            style={{ background: bg, boxShadow: shadow }}
          >
            <div className="px-5 pt-4 pb-4">
              {/* Header row */}
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <Zap className="w-3 h-3 text-white/40" fill="currentColor" />
                  <span className="text-[10px] font-medium tracking-widest uppercase text-white/40 font-body">
                    Screen Guard · nudge {nudgeCount}
                  </span>
                </div>
                <button onClick={handleDismiss} className="active:opacity-60 p-0.5">
                  <X className="w-4 h-4 text-white/40" />
                </button>
              </div>

              {/* Escalation dots */}
              <div className="flex gap-1 mb-3">
                {Array.from({ length: Math.max(5, nudgeCount) }).map((_, i) => (
                  <div
                    key={i}
                    className="h-1 flex-1 rounded-full transition-all"
                    style={{
                      background:
                        i < nudgeCount
                          ? "rgba(255,255,255,0.75)"
                          : "rgba(255,255,255,0.14)",
                    }}
                  />
                ))}
              </div>

              {/* Lock success */}
              {locked ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-2 py-1"
                >
                  <Check className="w-4 h-4 text-white" />
                  <p className="text-sm font-body font-semibold text-white">
                    {activeAppLabel} locked. Well done.
                  </p>
                </motion.div>
              ) : pickingDuration ? (
                /* Duration picker */
                <AnimatePresence>
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <p className="text-xs font-body text-white/70 mb-2.5">
                      Lock {activeAppLabel} for how long?
                    </p>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {LOCK_DURATIONS.map((d) => (
                        <motion.button
                          key={d.minutes}
                          whileTap={{ scale: 0.96 }}
                          disabled={locking}
                          onClick={() => handleLockConfirm(d.minutes)}
                          className="rounded-xl py-2.5 text-sm font-body font-semibold disabled:opacity-50"
                          style={{
                            background: "rgba(255,255,255,0.16)",
                            color: "white",
                            border: "1px solid rgba(255,255,255,0.2)",
                          }}
                        >
                          {locking ? "…" : d.label}
                        </motion.button>
                      ))}
                    </div>
                    <p className="text-[10px] text-white/35 font-body">
                      Minimum 30 min. Unlock early requires monk reflection.
                    </p>
                    <button
                      onClick={() => setPickingDuration(false)}
                      className="mt-2 text-xs text-white/40 font-body active:opacity-60"
                    >
                      Cancel
                    </button>
                  </motion.div>
                </AnimatePresence>
              ) : (
                /* Default nudge view */
                <>
                  <p className="text-white font-body text-sm leading-relaxed font-medium mb-3">
                    {currentNudge.message}
                  </p>

                  <div className="flex gap-2">
                    {currentNudge.suggest_lock && (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={handleLockPress}
                        className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-body font-semibold"
                        style={{
                          background: "rgba(255,255,255,0.18)",
                          color: "white",
                          border: "1px solid rgba(255,255,255,0.22)",
                        }}
                      >
                        <Lock className="w-3 h-3" />
                        Lock {activeAppLabel}
                      </motion.button>
                    )}
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={handleDismiss}
                      className="flex-1 rounded-xl py-2 text-xs font-body font-medium"
                      style={{
                        background: "rgba(255,255,255,0.08)",
                        color: "rgba(255,255,255,0.55)",
                      }}
                    >
                      I'm aware
                    </motion.button>
                  </div>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
