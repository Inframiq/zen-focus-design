import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

// ─── Types (mirrors HabitTracker storage) ─────────────────────────────────────

type HabitStatus = "pending" | "active" | "asking" | "done" | "missed";

interface Habit {
  id: string;
  name: string;
  emoji: string;
  scheduledTime: string;
  nudgeBefore: 10 | 15;
  duration: number;
  status: HabitStatus;
  nudgeSent: boolean;
  answeredViaPopup: boolean;
  manualChangeUsed: boolean;
  completed?: boolean;
}

interface StoredState {
  habits: Habit[];
  lastResetDate: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STORAGE_KEY = "zen_habits_v1";

function todayStr() { return new Date().toISOString().split("T")[0]; }

function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function shiftTime(hhmm: string, delta: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + delta;
  const wrap = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrap / 60)).padStart(2, "0")}:${String(wrap % 60).padStart(2, "0")}`;
}

function loadState(): StoredState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as StoredState;
    // migrate old boolean-based habits
    s.habits = s.habits.map((h) => {
      if (!h.status) {
        return { ...h, status: (h.completed ? "done" : "pending") as HabitStatus, nudgeSent: h.nudgeSent ?? false };
      }
      return h;
    });
    return s;
  } catch { return null; }
}

function saveState(state: StoredState) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

function sendNotif(title: string, body: string) {
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

// ─── Popup UI ─────────────────────────────────────────────────────────────────

interface PopupProps { habit: Habit; onAnswer: (done: boolean) => void; }

const CompletionPopup = ({ habit, onAnswer }: PopupProps) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 px-6"
  >
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 20 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className="w-full max-w-sm rounded-3xl bg-card shadow-2xl overflow-hidden"
    >
      <div className="h-1.5 w-full" style={{ background: "linear-gradient(90deg, hsl(235 55% 28%), hsl(248 48% 38%))" }} />
      <div className="p-7 text-center">
        <div className="w-16 h-16 rounded-2xl icon-emboss flex items-center justify-center text-3xl mx-auto mb-4">
          {habit.emoji}
        </div>
        <p className="font-display text-xl text-foreground mb-1">{habit.name}</p>
        <p className="text-sm text-muted-foreground font-body mb-6">
          Your {habit.duration}-min session just ended.<br />Did you complete it?
        </p>
        <div className="flex flex-col gap-3">
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => onAnswer(true)}
            className="w-full py-3.5 rounded-2xl font-body font-semibold text-sm text-white shadow-sm"
            style={{ background: "linear-gradient(135deg, hsl(235 55% 28%), hsl(248 48% 38%))" }}
          >
            Yes, I completed it ✓
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => onAnswer(false)}
            className="w-full py-3.5 rounded-2xl bg-muted text-muted-foreground font-body font-medium text-sm border border-border"
          >
            Not this time
          </motion.button>
        </div>
      </div>
    </motion.div>
  </motion.div>
);

// ─── Guard component ──────────────────────────────────────────────────────────

const HabitTimerGuard = () => {
  // Queue of habits that need a check-in popup
  const [popupQueue, setPopupQueue] = useState<Habit[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval>>();

  const currentPopup = popupQueue[0] ?? null;

  useEffect(() => {
    const tick = () => {
      const state = loadState();
      if (!state) return;

      const today = todayStr();
      // Daily reset
      if (state.lastResetDate !== today) {
        state.habits = state.habits.map((h) => ({ ...h, status: "pending" as HabitStatus, nudgeSent: false, answeredViaPopup: false, manualChangeUsed: false }));
        state.lastResetDate = today;
      }

      const now = nowHHMM();
      let dirty = false;
      const newlyAsking: Habit[] = [];

      const updated = state.habits.map((h): Habit => {
        if (h.status === "done" || h.status === "missed") return h;

        const nudgeAt  = shiftTime(h.scheduledTime, -h.nudgeBefore);
        const activeAt = h.scheduledTime;
        const askAt    = shiftTime(h.scheduledTime, h.duration);
        let next = { ...h };

        if (!next.nudgeSent && now >= nudgeAt && now < activeAt) {
          sendNotif(`⏰ ${h.name} in ${h.nudgeBefore} min`, `Get ready for your ${h.duration}-min session.`);
          next.nudgeSent = true;
          dirty = true;
        }

        if (next.status === "pending" && now >= activeAt && now < askAt) {
          next.status = "active";
          dirty = true;
        }

        if ((next.status === "pending" || next.status === "active") && now >= askAt) {
          next.status = "asking";
          sendNotif(`✅ How did ${h.name} go?`, `Your ${h.duration}-min block just ended — did you complete it?`);
          dirty = true;
          newlyAsking.push(next);
        }

        return next;
      });

      if (dirty) {
        saveState({ ...state, habits: updated });
        // Notify HabitTracker page to re-read (storage event doesn't fire in same tab, use custom event)
        window.dispatchEvent(new CustomEvent("zen_habits_updated"));
      }

      if (newlyAsking.length > 0) {
        setPopupQueue((q) => {
          const ids = new Set(q.map((x) => x.id));
          return [...q, ...newlyAsking.filter((x) => !ids.has(x.id))];
        });
      }
    };

    // Re-open popup when "Answer" button is tapped on the habit card
    const onOpenPopup = (e: Event) => {
      const id = (e as CustomEvent).detail as string;
      const state = loadState();
      if (!state) return;
      const habit = state.habits.find((h) => h.id === id);
      if (habit && habit.status === "asking") {
        setPopupQueue((q) => q.some((x) => x.id === id) ? q : [habit, ...q]);
      }
    };
    window.addEventListener("zen_habits_open_popup", onOpenPopup);

    tick();
    timerRef.current = setInterval(tick, 30_000);
    return () => {
      clearInterval(timerRef.current);
      window.removeEventListener("zen_habits_open_popup", onOpenPopup);
    };
  }, []);

  const answerHabit = (done: boolean) => {
    if (!currentPopup) return;
    const state = loadState();
    if (state) {
      const updated = state.habits.map((h) =>
        h.id === currentPopup.id
          ? { ...h, status: (done ? "done" : "missed") as HabitStatus, answeredViaPopup: true, manualChangeUsed: false }
          : h
      );
      saveState({ ...state, habits: updated });
      window.dispatchEvent(new CustomEvent("zen_habits_updated"));
    }
    setPopupQueue((q) => q.slice(1));
  };

  return (
    <AnimatePresence>
      {currentPopup && (
        <CompletionPopup key={currentPopup.id} habit={currentPopup} onAnswer={answerHabit} />
      )}
    </AnimatePresence>
  );
};

export default HabitTimerGuard;
