import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Clock, ChevronDown, ChevronUp, Square } from "lucide-react";
import { useScreenTime } from "@/lib/screen-time-context";
import { useDiscipline, DISCIPLINE_CONFIG } from "@/lib/discipline-context";

const APPS = [
  { id: "Instagram", icon: "📷" },
  { id: "YouTube", icon: "▶️" },
  { id: "Twitter", icon: "𝕏" },
  { id: "TikTok", icon: "🎵" },
  { id: "Reddit", icon: "👾" },
  { id: "Facebook", icon: "📘" },
];

const INITIAL_NUDGE_OPTIONS = [
  { mins: 15, label: "15 min" },
  { mins: 20, label: "20 min" },
  { mins: 25, label: "25 min" },
  { mins: 30, label: "30 min" },
];

function formatElapsed(secs: number) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

function buildDisplayIntervals(initialMins: number, decay: number, floorMins: number): number[] {
  const result: number[] = [];
  let cur = initialMins;
  while (cur > floorMins) {
    result.push(cur);
    cur = Math.max(floorMins, Math.round(cur * decay));
  }
  return result;
}

function nextNudgeLabel(
  nudgeCount: number,
  elapsedSeconds: number,
  intervals: number[] // in seconds
): string {
  // cumulative time until the NEXT nudge fires
  let cumulative = 0;
  for (let i = 0; i <= nudgeCount && i < intervals.length; i++) {
    cumulative += intervals[i];
  }
  const remaining = cumulative - elapsedSeconds;
  if (remaining <= 0) return "any moment";
  const m = Math.floor(remaining / 60);
  const s = remaining % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}

export default function SocialMediaGuard() {
  const {
    isTracking,
    activeApp,
    elapsedSeconds,
    nudgeCount,
    intervals,
    notifPermission,
    startTracking,
    stopTracking,
  } = useScreenTime();

  const { mode: disciplineMode } = useDiscipline();
  const disciplineCfg = DISCIPLINE_CONFIG[disciplineMode];

  const [expanded, setExpanded] = useState(false);
  const [selectedApp, setSelectedApp] = useState("Instagram");
  const [initialNudgeMins, setInitialNudgeMins] = useState(20);

  const displayIntervals = buildDisplayIntervals(
    initialNudgeMins,
    disciplineCfg.decay,
    disciplineCfg.floorMins
  );

  if (isTracking) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-6 mb-5 rounded-3xl overflow-hidden"
        style={{
          background:
            "linear-gradient(135deg, hsl(235 50% 20%) 0%, hsl(248 44% 34%) 100%)",
          boxShadow: "0 6px 24px -6px hsl(235 52% 28% / 0.45)",
        }}
      >
        <div className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-3.5 h-3.5 text-white/45" />
            <span className="text-[10px] font-medium tracking-widest uppercase text-white/45 font-body">
              Screen Guard · Active
            </span>
          </div>

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-2xl text-white leading-tight">
                {formatElapsed(elapsedSeconds)}
              </p>
              <p className="text-xs text-white/50 font-body mt-0.5">
                on {activeApp}
              </p>

              {/* Nudge dots */}
              <div className="flex gap-1.5 mt-3 flex-wrap">
                {Array.from({ length: Math.max(nudgeCount + 2, 5) }).map((_, i) => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{
                      background:
                        i < nudgeCount
                          ? "rgba(255,255,255,0.85)"
                          : i === nudgeCount
                          ? "rgba(255,255,255,0.35)"
                          : "rgba(255,255,255,0.12)",
                    }}
                  />
                ))}
              </div>
              <p className="text-[10px] text-white/35 font-body mt-1.5">
                {nudgeCount > 0 ? `${nudgeCount} nudge${nudgeCount > 1 ? "s" : ""} sent · ` : ""}
                Next in {nextNudgeLabel(nudgeCount, elapsedSeconds, intervals)}
              </p>
            </div>

            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={stopTracking}
              className="flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-body font-semibold flex-shrink-0"
              style={{
                background: "rgba(255,255,255,0.1)",
                color: "rgba(255,255,255,0.65)",
                border: "1px solid rgba(255,255,255,0.14)",
              }}
            >
              <Square className="w-3 h-3" />
              Stop
            </motion.button>
          </div>

          <div
            className="flex items-center gap-1.5 mt-3 pt-3"
            style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}
          >
            <Clock className="w-3 h-3 text-white/30" />
            <span className="text-[10px] text-white/30 font-body">
              Intervals: {intervals.slice(0, 6).map((s) => `${Math.round(s / 60)}m`).join(" → ")}…
            </span>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.7 }}
      className="mx-6 mb-5 rounded-3xl bg-card shadow-card overflow-hidden"
    >
      {/* Collapsed header */}
      <button
        className="w-full flex items-center justify-between px-5 py-4 active:opacity-80"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-2xl flex items-center justify-center"
            style={{
              background:
                "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
            }}
          >
            <Shield className="w-4 h-4 text-white" />
          </div>
          <div className="text-left">
            <p className="text-sm font-body font-semibold text-foreground leading-tight">
              Screen Guard
            </p>
            <p className="text-[11px] text-muted-foreground font-body">
              Escalating nudges while you scroll
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div
              className="px-5 pb-5"
              style={{ borderTop: "1px solid hsl(var(--border))" }}
            >
              {/* Active discipline mode badge */}
              <div className="mt-4 mb-2 flex items-center gap-2">
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-body font-semibold"
                  style={{
                    background: `${disciplineCfg.color}16`,
                    color: disciplineCfg.color,
                    border: `1px solid ${disciplineCfg.color}30`,
                  }}
                >
                  {disciplineCfg.label} mode
                </span>
                <span className="text-[11px] text-muted-foreground font-body">
                  · change in Profile
                </span>
              </div>

              {/* Notification permission notice */}
              {notifPermission !== "granted" && (
                <div
                  className="mt-4 mb-4 rounded-2xl px-3.5 py-2.5"
                  style={{
                    background: "hsl(42 70% 96%)",
                    border: "1px solid hsl(42 60% 85%)",
                  }}
                >
                  <p className="text-xs font-body text-amber-800">
                    Allow notifications so nudges reach you even when this tab is in the background.
                  </p>
                </div>
              )}

              {/* First nudge time */}
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground font-body mt-4 mb-2">
                First nudge after
              </p>
              <div className="flex gap-2 mb-1">
                {INITIAL_NUDGE_OPTIONS.map((o) => (
                  <motion.button
                    key={o.mins}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setInitialNudgeMins(o.mins)}
                    className="flex-1 rounded-2xl py-2.5 text-xs font-body font-semibold"
                    style={{
                      background:
                        initialNudgeMins === o.mins
                          ? "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))"
                          : "hsl(var(--muted))",
                      color:
                        initialNudgeMins === o.mins
                          ? "white"
                          : "hsl(var(--muted-foreground))",
                      boxShadow:
                        initialNudgeMins === o.mins
                          ? "0 3px 10px -3px hsl(235 52% 28% / 0.4)"
                          : undefined,
                    }}
                  >
                    {o.label}
                  </motion.button>
                ))}
              </div>

              {/* Preview of escalation */}
              <div className="flex items-center gap-1 mt-2 mb-4 flex-wrap">
                {displayIntervals.map((m, i) => (
                  <div key={i} className="flex items-center gap-1">
                    <span
                      className="text-[11px] font-body font-medium"
                      style={{
                        color: i === 0
                          ? "hsl(var(--foreground))"
                          : `hsl(235 40% ${30 + i * 8}%)`,
                        opacity: i === 0 ? 1 : Math.max(0.4, 1 - i * 0.1),
                      }}
                    >
                      {m}m
                    </span>
                    {i < displayIntervals.length - 1 && (
                      <span className="text-[10px] text-muted-foreground/40">→</span>
                    )}
                  </div>
                ))}
                <span className="text-[10px] text-muted-foreground/40 font-body">
                  → every 2m
                </span>
              </div>

              {/* App picker */}
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground font-body mb-2">
                App to guard
              </p>
              <div className="flex flex-wrap gap-2 mb-4">
                {APPS.map((a) => (
                  <motion.button
                    key={a.id}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setSelectedApp(a.id)}
                    className="flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-body font-medium"
                    style={{
                      background:
                        selectedApp === a.id
                          ? "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))"
                          : "hsl(var(--muted))",
                      color:
                        selectedApp === a.id
                          ? "white"
                          : "hsl(var(--muted-foreground))",
                    }}
                  >
                    <span>{a.icon}</span>
                    {a.id}
                  </motion.button>
                ))}
              </div>

              {/* Start button */}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  startTracking(selectedApp, initialNudgeMins);
                  setExpanded(false);
                }}
                className="w-full py-3.5 rounded-2xl text-sm font-semibold font-body text-white"
                style={{
                  background:
                    "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
                  boxShadow: "0 4px 18px -4px hsl(235 52% 28% / 0.45)",
                }}
              >
                Start guarding {selectedApp}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
