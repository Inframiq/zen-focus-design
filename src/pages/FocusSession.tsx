import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Pause, Play, Square, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

const FocusSession = () => {
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [remaining, setRemaining] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(true);
  const [isFinished, setIsFinished] = useState(false);
  const [ambientMode, setAmbientMode] = useState(true);

  useEffect(() => {
    if (!isRunning || remaining <= 0) return;
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setIsFinished(true);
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
    setIsRunning(false);
    setIsFinished(true);
    setRemaining(0);
  }, []);

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto relative flex flex-col items-center justify-center overflow-hidden">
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
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gradient-surface"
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
              className="font-display text-2xl text-foreground mb-2"
            >
              Session Complete
            </motion.h2>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="text-muted-foreground text-sm"
            >
              Well done. Your focus grows stronger.
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Timer section */}
      <div className="relative z-[1] flex flex-col items-center">
        <div className="relative w-72 h-72 flex items-center justify-center">
          {/* Progress ring */}
          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 300 300">
            <circle
              cx="150"
              cy="150"
              r="140"
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth="3"
            />
            <motion.circle
              cx="150"
              cy="150"
              r="140"
              fill="none"
              stroke="hsl(var(--primary))"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              transition={{ duration: 1, ease: "linear" }}
            />
          </svg>

          {/* Timer display */}
          <div className="text-center">
            <motion.p
              className="font-display text-6xl text-foreground tracking-tight"
              key={remaining}
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 1 }}
            >
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </motion.p>
            <p className="text-muted-foreground text-sm mt-2 font-body">Focus Session</p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-4 mt-10">
          <Button
            variant="outline"
            size="lg"
            className="rounded-full w-14 h-14 border-border bg-card/50"
            onClick={() => setIsRunning(!isRunning)}
          >
            {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </Button>

          <Button
            size="lg"
            className="rounded-full w-14 h-14 gradient-primary text-primary-foreground"
            onClick={handleFinish}
          >
            <Square className="w-5 h-5" />
          </Button>

          <Button
            variant="outline"
            size="lg"
            className="rounded-full h-14 px-5 border-border bg-card/50 text-sm font-body"
            onClick={handleExtend}
          >
            <Plus className="w-4 h-4 mr-1" /> 5m
          </Button>
        </div>

        {/* Ambient toggle */}
        <button
          onClick={() => setAmbientMode(!ambientMode)}
          className="mt-8 text-xs text-muted-foreground font-body opacity-60 hover:opacity-100 transition-opacity"
        >
          {ambientMode ? "Ambient On" : "Ambient Off"}
        </button>
      </div>
    </div>
  );
};

export default FocusSession;
