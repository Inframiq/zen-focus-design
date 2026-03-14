import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, ChevronRight } from "lucide-react";
import { FocusLock } from "@/hooks/use-focus-lock";
import UnlockGate from "./UnlockGate";

const APP_ICONS: Record<string, string> = {
  instagram: "📷",
  youtube: "▶️",
  twitter: "𝕏",
  tiktok: "🎵",
  reddit: "👾",
  facebook: "📘",
  snapchat: "👻",
  linkedin: "💼",
};

function useCountdown(endsAt: string) {
  const calc = () => Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000));
  const [remaining, setRemaining] = useState(calc);

  useEffect(() => {
    setRemaining(calc());
    const t = setInterval(() => setRemaining(calc()), 1000);
    return () => clearInterval(t);
  }, [endsAt]);

  const h = Math.floor(remaining / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  const s = remaining % 60;
  if (h > 0) return `${h}h ${m}m remaining`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s remaining`;
  return `${s}s remaining`;
}

interface FocusLockBannerProps {
  lock: FocusLock;
  onUnlocked: () => void;
  validateUnlock: (reason: string) => Promise<{ approved: boolean; message: string }>;
  unlockEarly: (reason?: string) => Promise<boolean>;
}

export default function FocusLockBanner({
  lock,
  onUnlocked,
  validateUnlock,
  unlockEarly,
}: FocusLockBannerProps) {
  const [showGate, setShowGate] = useState(false);
  const countdown = useCountdown(lock.ends_at);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-6 mb-5 rounded-3xl overflow-hidden"
        style={{
          background:
            "linear-gradient(135deg, hsl(15 70% 18%) 0%, hsl(25 62% 28%) 100%)",
          boxShadow: "0 6px 28px -6px hsl(15 70% 20% / 0.5)",
        }}
      >
        <div className="p-5">
          {/* Label */}
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-3.5 h-3.5 text-white/45" />
            <p className="text-[10px] font-medium tracking-widest uppercase text-white/45 font-body">
              Focus Lock Active
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-xl text-white leading-tight">
                {countdown}
              </p>
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {lock.locked_apps.map((app) => (
                  <span
                    key={app}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-body font-medium"
                    style={{
                      background: "rgba(255,255,255,0.1)",
                      color: "rgba(255,255,255,0.7)",
                    }}
                  >
                    {APP_ICONS[app] ?? "📱"}
                    <span className="capitalize">{app}</span>
                  </span>
                ))}
              </div>
            </div>

            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowGate(true)}
              className="flex-shrink-0 flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-body font-semibold"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: "rgba(255,255,255,0.65)",
                border: "1px solid rgba(255,255,255,0.14)",
              }}
            >
              Unlock
              <ChevronRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {showGate && (
          <UnlockGate
            lock={lock}
            onClose={() => setShowGate(false)}
            onUnlocked={() => {
              setShowGate(false);
              onUnlocked();
            }}
            validateUnlock={validateUnlock}
            unlockEarly={unlockEarly}
          />
        )}
      </AnimatePresence>
    </>
  );
}
