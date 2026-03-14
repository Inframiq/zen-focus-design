import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Lock, Shield, Unlock } from "lucide-react";
import { useFocusLock } from "@/hooks/use-focus-lock";
import UnlockGate from "@/components/UnlockGate";

const APPS = [
  { id: "instagram", label: "Instagram", icon: "📷" },
  { id: "youtube",   label: "YouTube",   icon: "▶️" },
  { id: "twitter",   label: "Twitter / X", icon: "𝕏" },
  { id: "tiktok",    label: "TikTok",    icon: "🎵" },
  { id: "reddit",    label: "Reddit",    icon: "👾" },
  { id: "facebook",  label: "Facebook",  icon: "📘" },
  { id: "snapchat",  label: "Snapchat",  icon: "👻" },
  { id: "linkedin",  label: "LinkedIn",  icon: "💼" },
];

const APP_ICONS: Record<string, string> = Object.fromEntries(
  APPS.map((a) => [a.id, a.icon])
);
const APP_NAMES: Record<string, string> = Object.fromEntries(
  APPS.map((a) => [a.id, a.label])
);

const DURATIONS = [
  { minutes: 30,  label: "30 min" },
  { minutes: 60,  label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
  { minutes: 480, label: "8 hours" },
];

// ── Live countdown ────────────────────────────────────────────────────────────
function useCountdown(endsAt: string | undefined) {
  const calc = () =>
    endsAt ? Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000)) : 0;
  const [secs, setSecs] = useState(calc);

  useEffect(() => {
    setSecs(calc());
    const t = setInterval(() => setSecs(calc()), 1000);
    return () => clearInterval(t);
  }, [endsAt]);

  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h ${m}m ${String(s).padStart(2, "0")}s`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function FocusLock() {
  const navigate = useNavigate();
  const { lock, createLock, validateUnlock, unlockEarly, fetchLock } =
    useFocusLock();

  const [selectedApps, setSelectedApps] = useState<string[]>(["instagram", "youtube"]);
  const [selectedDuration, setSelectedDuration] = useState(60);
  const [locking, setLocking] = useState(false);
  const [showUnlockGate, setShowUnlockGate] = useState(false);

  const countdown = useCountdown(lock?.ends_at);

  const toggleApp = (id: string) =>
    setSelectedApps((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );

  const handleLock = async () => {
    if (selectedApps.length === 0 || locking) return;
    setLocking(true);
    await createLock(selectedApps, selectedDuration);
    setLocking(false);
  };

  const activeDuration =
    DURATIONS.find((d) => d.minutes === selectedDuration)?.label ?? "";

  // ── Active lock view ────────────────────────────────────────────────────────
  if (lock) {
    return (
      <>
        <div className="min-h-screen gradient-surface max-w-md mx-auto pb-10">
          {/* Header */}
          <div className="flex items-center gap-3 px-5 pt-14 pb-6">
            <button
              onClick={() => navigate(-1)}
              className="active:opacity-60 p-1.5 -ml-1.5 rounded-xl"
            >
              <ArrowLeft className="w-5 h-5 text-muted-foreground" />
            </button>
            <div>
              <p className="text-[10px] font-medium tracking-widest uppercase text-muted-foreground font-body">
                Monk Mode
              </p>
              <h1 className="font-display text-2xl text-foreground">Focus Lock</h1>
            </div>
            <Shield className="w-5 h-5 text-muted-foreground ml-auto" />
          </div>

          {/* Active lock card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-5 rounded-3xl overflow-hidden mb-5"
            style={{
              background:
                "linear-gradient(135deg, hsl(15 70% 18%) 0%, hsl(25 62% 28%) 100%)",
              boxShadow: "0 8px 32px -8px hsl(15 70% 20% / 0.55)",
            }}
          >
            <div className="p-6">
              <div className="flex items-center gap-2 mb-4">
                <Shield className="w-3.5 h-3.5 text-white/45" />
                <p className="text-[10px] font-medium tracking-widest uppercase text-white/45 font-body">
                  Lock Active
                </p>
              </div>

              {/* Countdown */}
              <p className="font-display text-4xl text-white mb-1">{countdown}</p>
              <p className="text-xs text-white/45 font-body mb-5">remaining</p>

              {/* Locked apps */}
              <div className="flex flex-wrap gap-2 mb-6">
                {lock.locked_apps.map((app) => (
                  <span
                    key={app}
                    className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-body font-medium"
                    style={{
                      background: "rgba(255,255,255,0.12)",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    {APP_ICONS[app] ?? "📱"}
                    {APP_NAMES[app] ?? app}
                  </span>
                ))}
              </div>

              {/* Info row */}
              <div
                className="flex items-center justify-between pt-4"
                style={{ borderTop: "1px solid rgba(255,255,255,0.1)" }}
              >
                <p className="text-[11px] text-white/35 font-body">
                  Locked for {lock.duration_minutes} min total
                </p>
                <p className="text-[11px] text-white/35 font-body">
                  Auto-unlocks when time ends
                </p>
              </div>
            </div>
          </motion.div>

          {/* Unlock early section */}
          <div className="mx-5">
            <div
              className="rounded-3xl p-5 mb-4"
              style={{
                background: "hsl(var(--card))",
                boxShadow: "0 2px 16px -4px hsl(235 25% 28% / 0.1)",
              }}
            >
              <p className="font-display text-base text-foreground mb-1">
                Need to unlock early?
              </p>
              <p className="text-xs text-muted-foreground font-body mb-4 leading-relaxed">
                The monk will ask why. Share an honest reason — if it's genuine,
                the lock opens. The apps unlock automatically when the timer ends.
              </p>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowUnlockGate(true)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-semibold font-body"
                style={{
                  background:
                    "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
                  color: "white",
                  boxShadow: "0 4px 18px -4px hsl(235 52% 28% / 0.45)",
                }}
              >
                <Unlock className="w-4 h-4" />
                Reflect & Unlock Early
              </motion.button>
            </div>

            <p className="text-center text-[11px] text-muted-foreground font-body leading-relaxed">
              You set this lock with intention.{"\n"}The discomfort is temporary — the growth is not.
            </p>
          </div>
        </div>

        {/* Unlock gate overlay */}
        <AnimatePresence>
          {showUnlockGate && (
            <UnlockGate
              lock={lock}
              onClose={() => setShowUnlockGate(false)}
              onUnlocked={() => {
                setShowUnlockGate(false);
                fetchLock();
              }}
              validateUnlock={validateUnlock}
              unlockEarly={unlockEarly}
            />
          )}
        </AnimatePresence>
      </>
    );
  }

  // ── Setup view (no active lock) ─────────────────────────────────────────────
  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto pb-10">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 pt-14 pb-6">
        <button
          onClick={() => navigate(-1)}
          className="active:opacity-60 p-1.5 -ml-1.5 rounded-xl"
        >
          <ArrowLeft className="w-5 h-5 text-muted-foreground" />
        </button>
        <div>
          <p className="text-[10px] font-medium tracking-widest uppercase text-muted-foreground font-body">
            Monk Mode
          </p>
          <h1 className="font-display text-2xl text-foreground">Focus Lock</h1>
        </div>
        <Shield className="w-5 h-5 text-muted-foreground ml-auto" />
      </div>

      {/* App selector */}
      <div className="px-5 mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground font-body mb-3">
          Apps to lock
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {APPS.map((app) => {
            const selected = selectedApps.includes(app.id);
            return (
              <motion.button
                key={app.id}
                whileTap={{ scale: 0.97 }}
                onClick={() => toggleApp(app.id)}
                className="flex items-center gap-3 rounded-2xl px-4 py-3.5"
                style={{
                  background: selected
                    ? "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))"
                    : "hsl(var(--card))",
                  border: selected ? "none" : "1px solid hsl(var(--border))",
                  boxShadow: selected
                    ? "0 4px 16px -4px hsl(235 52% 28% / 0.4)"
                    : "0 1px 4px -1px hsl(235 25% 28% / 0.06)",
                }}
              >
                <span className="text-lg leading-none">{app.icon}</span>
                <span
                  className="text-sm font-body font-medium"
                  style={{ color: selected ? "white" : "hsl(var(--foreground))" }}
                >
                  {app.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Duration selector */}
      <div className="px-5 mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground font-body mb-3">
          Duration
        </p>
        <div className="flex gap-2 flex-wrap">
          {DURATIONS.map((d) => {
            const active = selectedDuration === d.minutes;
            return (
              <motion.button
                key={d.minutes}
                whileTap={{ scale: 0.96 }}
                onClick={() => setSelectedDuration(d.minutes)}
                className="rounded-2xl px-4 py-2.5 text-sm font-body font-medium"
                style={{
                  background: active
                    ? "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))"
                    : "hsl(var(--card))",
                  color: active ? "white" : "hsl(var(--foreground))",
                  border: active ? "none" : "1px solid hsl(var(--border))",
                  boxShadow: active
                    ? "0 3px 12px -3px hsl(235 52% 28% / 0.4)"
                    : undefined,
                }}
              >
                {d.label}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* CTA */}
      <div className="px-5">
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={handleLock}
          disabled={selectedApps.length === 0 || locking}
          className="w-full py-4 rounded-2xl text-white text-sm font-semibold font-body flex items-center justify-center gap-2 disabled:opacity-50"
          style={{
            background:
              "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
            boxShadow: "0 6px 24px -6px hsl(235 52% 28% / 0.5)",
          }}
        >
          <Lock className="w-4 h-4" />
          {locking ? "Activating…" : `Lock for ${activeDuration}`}
        </motion.button>

        <p
          className="text-center text-xs font-body mt-4 leading-relaxed"
          style={{ color: "hsl(235 15% 55%)" }}
        >
          Apps unlock automatically when the timer ends.{"\n"}
          Unlocking early requires a reflection with the monk.
        </p>
      </div>
    </div>
  );
}
