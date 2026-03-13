import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Pause, Play, Square, Plus, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

interface SessionState {
  duration?: number;  // seconds
  title?: string;
}

const FocusSession = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { session } = useAuth();
  const state = (location.state as SessionState) ?? {};

  const totalSecs = state.duration ?? 25 * 60;
  const sessionTitle = state.title ?? "Focus Session";

  const [totalSeconds, setTotalSeconds] = useState(totalSecs);
  const [remaining, setRemaining] = useState(totalSecs);
  const [isRunning, setIsRunning] = useState(true);
  const [isFinished, setIsFinished] = useState(false);
  const [ambientMode, setAmbientMode] = useState(true);
  const savedRef = useRef(false);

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
          planned_duration: totalSecs,
          actual_duration: actualDuration,
          distraction_count: 0,
        }),
      });
    } catch (_) {}
  }, [session, totalSecs]);

  useEffect(() => {
    if (!isRunning || remaining <= 0) return;
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setIsFinished(true);
          saveSession(totalSeconds);   // timer ran to completion
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, remaining]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const progress = 1 - remaining / totalSeconds;
  const circumference = 2 * Math.PI * 140;

  const handleExtend = useCallback(() => {
    setTotalSeconds((prev) => prev + 5 * 60);
    setRemaining((prev) => prev + 5 * 60);
  }, []);

  const handleFinish = useCallback(() => {
    const elapsed = totalSeconds - remaining;
    setIsRunning(false);
    setIsFinished(true);
    setRemaining(0);
    saveSession(elapsed);   // user manually ended
  }, [totalSeconds, remaining, saveSession]);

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

      {/* Ambient breathing background */}
      {ambientMode && (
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
                  setIsFinished(false);
                  setRemaining(totalSecs);
                  setTotalSeconds(totalSecs);
                  setIsRunning(true);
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
              {isRunning ? "Stay present" : "Paused"}
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-4 mt-10">
          <Button variant="outline" size="lg"
            className="rounded-full w-14 h-14 border-border bg-card/50"
            onClick={() => setIsRunning(!isRunning)}
          >
            {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </Button>

          <Button size="lg"
            className="rounded-full w-14 h-14 gradient-primary text-primary-foreground"
            onClick={handleFinish}
          >
            <Square className="w-5 h-5" />
          </Button>

          {totalSecs >= 5 * 60 && (
            <Button variant="outline" size="lg"
              className="rounded-full h-14 px-5 border-border bg-card/50 text-sm font-body"
              onClick={handleExtend}
            >
              <Plus className="w-4 h-4 mr-1" /> 5m
            </Button>
          )}
        </div>

        <button
          onClick={() => setAmbientMode(!ambientMode)}
          className="mt-8 text-xs text-muted-foreground font-body opacity-60 active:opacity-100 transition-opacity"
        >
          {ambientMode ? "Ambient On" : "Ambient Off"}
        </button>
      </div>
    </div>
  );
};

export default FocusSession;
