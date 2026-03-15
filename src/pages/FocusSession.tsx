import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Pause, Play, Square, Plus, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

// ─── Session persistence ───────────────────────────────────────────────────────
// Uses sessionStorage so state survives tab switches within the same browser
// session, but NOT across fresh page loads or new route navigations.

const STORE_KEY = "zen_focus_active_v1";

interface StoredSession {
  sessionTitle: string;
  totalSecs: number;
  remaining: number;
  hasStarted: boolean;
  isRunning: boolean;
  ambientMode: boolean;
  savedAtMs: number; // epoch ms — used to calculate drift when tab was hidden
}

function loadStored(title: string, totalSecs: number): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const s: StoredSession = JSON.parse(raw);
    // Only restore if this is the same session (title + duration match)
    if (s.sessionTitle !== title || s.totalSecs !== totalSecs) return null;
    return s;
  } catch {
    return null;
  }
}

function persistSession(s: StoredSession) {
  try { sessionStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

function clearStored() {
  try { sessionStorage.removeItem(STORE_KEY); } catch { /* ignore */ }
}

// ─── Component ────────────────────────────────────────────────────────────────

interface SessionState {
  duration?: number;
  title?: string;
}

const FocusSession = () => {
  const navigate   = useNavigate();
  const location   = useLocation();
  const { session } = useAuth();
  const routeState = (location.state as SessionState) ?? {};

  const totalSecsFromRoute = routeState.duration ?? 25 * 60;
  const sessionTitle       = routeState.title    ?? "Focus Session";

  // ── Initialise from sessionStorage if this is a tab-switch return ──────────
  const restored = loadStored(sessionTitle, totalSecsFromRoute);

  const [totalSeconds, setTotalSeconds] = useState<number>(
    restored ? restored.totalSecs : totalSecsFromRoute
  );

  const [remaining, setRemaining] = useState<number>(() => {
    if (!restored) return totalSecsFromRoute;
    // If the timer was running while away, subtract elapsed wall-clock time
    if (restored.isRunning && restored.hasStarted) {
      const drift = (Date.now() - restored.savedAtMs) / 1000;
      return Math.max(0, restored.remaining - drift);
    }
    return restored.remaining;
  });

  const [hasStarted,  setHasStarted]  = useState<boolean>(restored?.hasStarted  ?? false);
  const [isRunning,   setIsRunning]   = useState<boolean>(restored?.isRunning   ?? false);
  const [ambientMode, setAmbientMode] = useState<boolean>(restored?.ambientMode ?? true);
  const [isFinished,  setIsFinished]  = useState<boolean>(false);

  const savedRef = useRef(false);

  // ── Persist state on every meaningful change ───────────────────────────────
  useEffect(() => {
    if (isFinished) { clearStored(); return; }
    persistSession({
      sessionTitle,
      totalSecs: totalSeconds,
      remaining,
      hasStarted,
      isRunning,
      ambientMode,
      savedAtMs: Date.now(),
    });
  }, [remaining, isRunning, hasStarted, ambientMode, totalSeconds, isFinished]);

  // ── Save session to backend ────────────────────────────────────────────────
  const saveSession = useCallback(async (actualDuration: number) => {
    if (savedRef.current) return;
    savedRef.current = true;
    const token = session?.access_token;
    if (!token) return;
    try {
      await fetch(`${API_URL}/focus/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          planned_duration:   totalSecsFromRoute,
          actual_duration:    actualDuration,
          distraction_count:  0,
        }),
      });
    } catch (_) {}
  }, [session, totalSecsFromRoute]);

  // ── Countdown tick ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isRunning || remaining <= 0) return;
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setIsFinished(true);
          clearStored();
          saveSession(totalSeconds);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, remaining]);

  // ── Derived display values ─────────────────────────────────────────────────
  const minutes      = Math.floor(remaining / 60);
  const seconds      = remaining % 60;
  const progress     = 1 - remaining / totalSeconds;
  const circumference = 2 * Math.PI * 140;

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleStart = useCallback(() => {
    setHasStarted(true);
    setIsRunning(true);
  }, []);

  const handlePauseResume = useCallback(() => {
    setIsRunning((r) => !r);
  }, []);

  const handleExtend = useCallback(() => {
    setTotalSeconds((p) => p + 5 * 60);
    setRemaining((p) => p + 5 * 60);
  }, []);

  const handleFinish = useCallback(() => {
    const elapsed = totalSeconds - remaining;
    setIsRunning(false);
    setIsFinished(true);
    setRemaining(0);
    clearStored();
    saveSession(elapsed);
  }, [totalSeconds, remaining, saveSession]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto relative flex flex-col items-center justify-center overflow-hidden">

      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="absolute top-12 left-5 flex items-center gap-1.5 text-muted-foreground text-sm font-body active:text-foreground transition-colors z-20"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Ambient breathing background — only while actively running */}
      {ambientMode && isRunning && (
        <motion.div
          className="absolute inset-0 opacity-30"
          animate={{
            background: [
              "radial-gradient(circle at 50% 50%, hsl(235 55% 28% / 0.08) 0%, transparent 70%)",
              "radial-gradient(circle at 50% 50%, hsl(235 55% 28% / 0.15) 0%, transparent 60%)",
              "radial-gradient(circle at 50% 50%, hsl(235 55% 28% / 0.08) 0%, transparent 70%)",
            ],
          }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />
      )}

      {/* Completion overlay */}
      <AnimatePresence>
        {isFinished && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gradient-surface px-8"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.2 }}
              className="w-20 h-20 rounded-full bg-accent/20 flex items-center justify-center mb-6"
            >
              <span className="text-3xl">✦</span>
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="font-display text-2xl text-foreground mb-2 text-center"
            >
              Session Complete
            </motion.h2>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="text-muted-foreground text-sm font-body text-center"
            >
              Well done. Your focus grows stronger.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              className="flex flex-col gap-3 mt-10 w-full max-w-xs"
            >
              <Button
                className="w-full rounded-2xl gradient-primary text-primary-foreground font-body"
                onClick={() => navigate("/")}
              >
                Back to Home
              </Button>
              <Button
                variant="outline"
                className="w-full rounded-2xl font-body"
                onClick={() => {
                  savedRef.current = false;
                  clearStored();
                  setIsFinished(false);
                  setHasStarted(false);
                  setIsRunning(false);
                  setRemaining(totalSecsFromRoute);
                  setTotalSeconds(totalSecsFromRoute);
                }}
              >
                Start Again
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Timer section */}
      <div className="relative z-[1] flex flex-col items-center">
        <motion.p
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-xs font-body text-muted-foreground uppercase tracking-widest mb-8 text-center px-6"
        >
          {sessionTitle}
        </motion.p>

        {/* Ring + time */}
        <div className="relative w-72 h-72 flex items-center justify-center">
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 300 300">
            <circle cx="150" cy="150" r="140" fill="none"
              stroke="hsl(var(--border))" strokeWidth="3" />
            <motion.circle cx="150" cy="150" r="140" fill="none"
              stroke="hsl(var(--primary))" strokeWidth="3" strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              transition={{ duration: 1, ease: "linear" }}
            />
          </svg>

          <div className="text-center">
            <motion.p
              className="font-display text-6xl text-foreground tracking-tight"
              key={remaining}
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 1 }}
            >
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </motion.p>
            <p className="text-muted-foreground text-sm mt-2 font-body">
              {!hasStarted ? "Ready to begin" : isRunning ? "Stay present" : "Paused"}
            </p>
          </div>
        </div>

        {/* ── Controls ── */}
        <div className="flex items-center gap-4 mt-10">
          {!hasStarted ? (
            /* Pre-start: single Start button */
            <Button
              size="lg"
              className="rounded-full h-14 px-8 gradient-primary text-primary-foreground font-body text-base font-semibold"
              onClick={handleStart}
            >
              <Play className="w-5 h-5 mr-2" />
              Start
            </Button>
          ) : (
            /* In-session: pause / stop / +5m */
            <>
              <Button
                variant="outline" size="lg"
                className="rounded-full w-14 h-14 border-border bg-card/50"
                onClick={handlePauseResume}
              >
                {isRunning
                  ? <Pause className="w-5 h-5" />
                  : <Play  className="w-5 h-5" />}
              </Button>

              <Button
                size="lg"
                className="rounded-full w-14 h-14 gradient-primary text-primary-foreground"
                onClick={handleFinish}
              >
                <Square className="w-5 h-5" />
              </Button>

              {totalSecsFromRoute >= 5 * 60 && (
                <Button
                  variant="outline" size="lg"
                  className="rounded-full h-14 px-5 border-border bg-card/50 text-sm font-body"
                  onClick={handleExtend}
                >
                  <Plus className="w-4 h-4 mr-1" /> 5m
                </Button>
              )}
            </>
          )}
        </div>

        {/* Ambient toggle — only while session is running */}
        {isRunning && (
          <button
            onClick={() => setAmbientMode((a) => !a)}
            className="mt-8 text-xs text-muted-foreground font-body opacity-60 active:opacity-100 transition-opacity"
          >
            {ambientMode ? "Ambient On" : "Ambient Off"}
          </button>
        )}
      </div>
    </div>
  );
};

export default FocusSession;
