import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Bell, Clock, Check, Pencil, Trash2, X, Timer, ChevronDown, CalendarDays,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  type CalendarProvider,
  addToAppleCalendar,
  removeFromAppleCalendar,
  updateAppleCalendarEvent,
  createGoogleCalendarEvent,
  updateGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
} from "@/lib/calendar-sync";

// ─── Types ────────────────────────────────────────────────────────────────────

// Status lifecycle: pending → active → asking → done | missed
type HabitStatus = "pending" | "active" | "asking" | "done" | "missed";

interface Habit {
  id: string;
  name: string;
  emoji: string;
  scheduledTime: string;  // "HH:MM" 24 h
  nudgeBefore: 10 | 15;
  duration: number;       // minutes
  status: HabitStatus;
  nudgeSent: boolean;
  answeredViaPopup: boolean;  // locked after popup answer
  manualChangeUsed: boolean;  // one manual override per day used
  calendarSync?: CalendarProvider;
  calendarUid?: string;           // ICS UID for Apple Calendar cancel
  // legacy compat
  completed?: boolean;
  completionAsked?: boolean;
}

interface StoredState {
  habits: Habit[];
  lastResetDate: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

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

function migrateHabit(h: Habit): Habit {
  if (!h.status) {
    let status: HabitStatus = "pending";
    if ((h as any).completed) status = "done";
    else if ((h as any).completionAsked) status = "asking";
    return { ...h, status, nudgeSent: h.nudgeSent ?? false, answeredViaPopup: false, manualChangeUsed: false };
  }
  return {
    ...h,
    answeredViaPopup: h.answeredViaPopup ?? false,
    manualChangeUsed: h.manualChangeUsed ?? false,
  };
}

function loadState(): StoredState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as StoredState;
      return { ...s, habits: s.habits.map(migrateHabit) };
    }
  } catch { /* ignore */ }
  return { habits: [], lastResetDate: todayStr() };
}

function persist(state: StoredState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function maybeReset(state: StoredState): StoredState {
  if (state.lastResetDate === todayStr()) return state;
  return {
    habits: state.habits.map((h) => ({
      ...h,
      status: "pending" as HabitStatus,
      nudgeSent: false,
      answeredViaPopup: false,
      manualChangeUsed: false,
    })),
    lastResetDate: todayStr(),
  };
}

// ─── Notifications ────────────────────────────────────────────────────────────

async function requestNotifPermission() {
  if (typeof Notification === "undefined") return;
  if (Notification.permission === "default") await Notification.requestPermission();
}

function sendNotif(title: string, body: string) {
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

// ─── Time display ─────────────────────────────────────────────────────────────

function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ampm}`;
}

// ─── Emoji options ────────────────────────────────────────────────────────────

const EMOJIS = ["📚", "🏋️", "🧘", "✍️", "🎯", "💧", "🌅", "🎵", "🏃", "🍎", "🛌", "🧠", "🎨", "💊", "🌿"];

// ─── Habit Form ───────────────────────────────────────────────────────────────

interface FormState {
  name: string; emoji: string; scheduledTime: string;
  nudgeBefore: 10 | 15; duration: number;
  calendarSync: CalendarProvider;
}

const blankForm = (): FormState => ({ name: "", emoji: "📚", scheduledTime: "08:00", nudgeBefore: 10, duration: 20, calendarSync: "none" });

function habitToForm(h: Habit): FormState {
  return { name: h.name, emoji: h.emoji, scheduledTime: h.scheduledTime, nudgeBefore: h.nudgeBefore, duration: h.duration, calendarSync: h.calendarSync ?? "none" };
}

interface HabitFormProps { initial?: Habit; onSave: (f: FormState) => void; onCancel: () => void; }

const HabitForm = ({ initial, onSave, onCancel }: HabitFormProps) => {
  const [form, setForm] = useState<FormState>(initial ? habitToForm(initial) : blankForm());
  const [showEmoji, setShowEmoji] = useState(false);
  const [submitPressed, setSubmitPressed] = useState(false);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.name.trim().length > 0 && form.duration >= 1;
  const sliderPct = ((form.duration - 1) / (120 - 1)) * 100;

  // ── Design tokens ──────────────────────────────────────────────────────────
  const BG        = "#f0f2f8";
  const LIGHT     = "rgba(255,255,255,0.95)";
  const DARK      = "rgba(140,155,185,0.45)";
  const ACCENT    = "linear-gradient(135deg, #6366f1, #8b5cf6)";  // indigo→violet
  const TEXT_H    = "#1a1f3c";   // headline
  const TEXT_B    = "#5a6080";   // body / label
  const TEXT_M    = "#9098b8";   // muted

  const raised = {
    background: `linear-gradient(145deg, #f6f8ff, ${BG})`,
    boxShadow: `4px 4px 10px ${DARK}, -3px -3px 8px ${LIGHT}`,
  };
  const sunken = {
    background: `linear-gradient(145deg, #e6e9f4, #f6f8ff)`,
    boxShadow: `inset 2px 2px 5px ${DARK}, inset -2px -2px 4px ${LIGHT}`,
    border: "none", outline: "none",
  };
  const accentRaised = {
    background: ACCENT,
    boxShadow: `4px 4px 12px rgba(99,102,241,0.38), -2px -2px 6px ${LIGHT}, inset 0 1px 0 rgba(255,255,255,0.18)`,
  };
  const accentPressed = {
    background: ACCENT,
    boxShadow: `inset 3px 3px 7px rgba(0,0,0,0.22), inset -1px -1px 3px rgba(255,255,255,0.08)`,
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center px-4"
      style={{ paddingBottom: 80, background: "rgba(15,18,45,0.5)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <motion.div
        initial={{ y: 48, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 48, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="w-full max-w-md rounded-[32px] flex flex-col overflow-hidden"
        style={{
          maxHeight: "calc(100vh - 160px)",
          background: `linear-gradient(170deg, #f8faff 0%, ${BG} 100%)`,
          boxShadow: "0 40px 80px rgba(20,28,90,0.18), 0 10px 28px rgba(20,28,90,0.10), inset 0 1px 0 rgba(255,255,255,0.98)",
          border: "1px solid rgba(255,255,255,0.9)",
        }}
      >
        {/* ── Scrollable body ───────────────────────────────────────────── */}
        <div className="overflow-y-auto flex-1 overscroll-contain" style={{ padding: "28px 24px 8px" }}>

          {/* Header */}
          <div className="flex items-start justify-between mb-7">
            <div>
              <p className="font-body font-semibold mb-0.5" style={{ fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", color: TEXT_M }}>
                {initial ? "Editing" : "Creating"}
              </p>
              <h2 className="font-display font-bold" style={{ fontSize: 26, color: TEXT_H, letterSpacing: "-0.025em", lineHeight: 1.1 }}>
                {initial ? "Edit Habit" : "New Habit"}
              </h2>
            </div>
            <motion.button
              whileTap={{ scale: 0.88 }}
              onClick={onCancel}
              className="w-10 h-10 rounded-full flex items-center justify-center mt-1"
              style={raised}
            >
              <X style={{ width: 16, height: 16, color: TEXT_B }} />
            </motion.button>
          </div>

          {/* Emoji + name — full width layout */}
          <div className="mb-6">
            <p className="font-body font-semibold mb-2" style={{ fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase", color: TEXT_M }}>Habit</p>
            <div className="flex gap-3 items-center">
              {/* Emoji with glow */}
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={() => setShowEmoji((v) => !v)}
                className="flex-shrink-0 flex items-center justify-center"
                style={{
                  width: 60, height: 60, borderRadius: 20, fontSize: 28,
                  ...(showEmoji ? sunken : raised),
                  position: "relative",
                }}
              >
                <span style={{ filter: "drop-shadow(0 2px 6px rgba(99,102,241,0.35))" }}>{form.emoji}</span>
              </motion.button>

              <input
                className="flex-1 rounded-2xl px-4 font-body font-medium placeholder:font-normal"
                style={{ ...sunken, color: TEXT_H, fontSize: 15, height: 52 }}
                placeholder="e.g. Morning run"
                value={form.name}
                maxLength={32}
                onChange={(e) => set("name", e.target.value)}
              />
            </div>
          </div>

          {/* Emoji grid */}
          <AnimatePresence>
            {showEmoji && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-6">
                <div className="flex flex-wrap gap-2 p-3 rounded-2xl" style={sunken}>
                  {EMOJIS.map((e) => (
                    <motion.button
                      key={e} whileTap={{ scale: 0.82 }}
                      onClick={() => { set("emoji", e); setShowEmoji(false); }}
                      style={{
                        width: 40, height: 40, borderRadius: 12, fontSize: 20,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        ...(form.emoji === e ? accentRaised : raised),
                      }}
                    >
                      {e}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Scheduled time */}
          <div className="mb-6">
            <p className="font-body font-semibold mb-2" style={{ fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase", color: TEXT_M }}>
              Scheduled Time
            </p>
            <div className="relative">
              <input
                type="time"
                className="w-full rounded-2xl px-4 font-body font-medium"
                style={{ ...sunken, color: TEXT_H, fontSize: 15, height: 52 }}
                value={form.scheduledTime}
                onChange={(e) => set("scheduledTime", e.target.value)}
              />
              <Clock style={{ position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)", width: 16, height: 16, color: TEXT_M, pointerEvents: "none" }} />
            </div>
          </div>

          {/* Nudge */}
          <div className="mb-6">
            <p className="font-body font-semibold mb-2" style={{ fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase", color: TEXT_M }}>
              Remind Me Before
            </p>
            <div className="flex gap-3">
              {([10, 15] as const).map((n) => {
                const active = form.nudgeBefore === n;
                return (
                  <motion.button
                    key={n}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => set("nudgeBefore", n)}
                    className="flex-1 font-body font-semibold"
                    style={{
                      height: 52, borderRadius: 16, fontSize: 14,
                      color: active ? "#fff" : TEXT_B,
                      transition: "all 0.18s ease",
                      ...(active ? accentRaised : raised),
                    }}
                  >
                    {n} min
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Duration slider */}
          <div className="mb-2">
            <div className="flex items-center justify-between mb-2">
              <p className="font-body font-semibold" style={{ fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase", color: TEXT_M }}>
                Time to Invest
              </p>
              <span className="font-body font-bold" style={{ fontSize: 13, color: "#6366f1" }}>
                {form.duration} min
              </span>
            </div>

            {/* Track */}
            <div className="relative flex items-center" style={{ height: 36 }}>
              {/* Sunken groove */}
              <div className="absolute inset-x-0 rounded-full" style={{
                height: 10,
                background: `linear-gradient(145deg, #dde0ee, #f2f4fb)`,
                boxShadow: `inset 2px 2px 4px ${DARK}, inset -1px -1px 3px ${LIGHT}`,
              }} />
              {/* Indigo→violet fill */}
              <div className="absolute left-0 rounded-full" style={{
                height: 10,
                width: `${sliderPct}%`,
                background: ACCENT,
                boxShadow: "0 1px 6px rgba(99,102,241,0.45)",
                transition: "width 0.05s linear",
              }} />
              {/* Native input — invisible but interactive */}
              <input
                type="range" min={1} max={120} step={5} value={form.duration}
                onChange={(e) => set("duration", Number(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                style={{ zIndex: 10 }}
              />
              {/* Glossy thumb */}
              <div className="absolute pointer-events-none" style={{
                left: `calc(${sliderPct}% - 15px)`,
                width: 30, height: 30, borderRadius: "50%",
                background: "linear-gradient(145deg, #ffffff, #dfe3f5)",
                boxShadow: `4px 4px 10px ${DARK}, -3px -3px 6px ${LIGHT}, inset 0 1px 2px rgba(255,255,255,1)`,
                zIndex: 5,
                transition: "left 0.05s linear",
              }} />
            </div>

            <div className="flex justify-between mt-1 px-0.5" style={{ fontSize: 10, color: TEXT_M, fontFamily: "DM Sans, sans-serif" }}>
              <span>1 min</span><span>1 hour</span><span>2 hours</span>
            </div>
          </div>

          {/* Calendar Sync */}
          <div className="mt-6">
            <div className="flex items-center gap-2 mb-2">
              <CalendarDays style={{ width: 12, height: 12, color: TEXT_M }} />
              <p className="font-body font-semibold" style={{ fontSize: 10, letterSpacing: "0.13em", textTransform: "uppercase", color: TEXT_M }}>
                Sync to Calendar
              </p>
            </div>
            <div className="flex gap-2">
              {(["none", "apple", "google"] as const).map((opt) => {
                const active = form.calendarSync === opt;
                const label = opt === "none" ? "None" : opt === "apple" ? "🍎 Apple" : "🗓 Google";
                return (
                  <motion.button
                    key={opt}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => set("calendarSync", opt)}
                    className="flex-1 font-body font-semibold"
                    style={{
                      height: 44, borderRadius: 14, fontSize: 12,
                      color: active ? "#fff" : TEXT_B,
                      transition: "all 0.18s ease",
                      ...(active ? accentRaised : raised),
                    }}
                  >
                    {label}
                  </motion.button>
                );
              })}
            </div>
            <AnimatePresence>
              {form.calendarSync !== "none" && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                  className="font-body overflow-hidden"
                  style={{ fontSize: 11, color: TEXT_M, lineHeight: 1.5, marginTop: 8 }}
                >
                  {form.calendarSync === "apple"
                    ? "An .ics file will download — open it to import into Apple Calendar. Deleting the habit downloads a cancel file to remove the event."
                    : "Google Calendar will open in a new tab with the event pre-filled as a daily recurring event. To delete, remove it manually from Google Calendar."}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

        </div>{/* end scrollable */}

        {/* ── Hero submit button ─────────────────────────────────────────── */}
        <div style={{
          padding: "16px 24px 28px",
          background: `linear-gradient(170deg, #f8faff, ${BG})`,
          borderTop: "1px solid rgba(210,215,235,0.6)",
        }}>
          <motion.button
            onClick={() => valid && onSave(form)}
            whileTap={valid ? { scale: 0.975 } : {}}
            onPointerDown={() => valid && setSubmitPressed(true)}
            onPointerUp={() => setSubmitPressed(false)}
            onPointerLeave={() => setSubmitPressed(false)}
            className="w-full font-body font-bold"
            style={{
              height: 56, borderRadius: 18, fontSize: 15,
              letterSpacing: "0.01em",
              transition: "box-shadow 0.12s ease, transform 0.12s ease",
              ...(
                !valid ? {
                  background: `linear-gradient(145deg, #edeff8, ${BG})`,
                  boxShadow: `3px 3px 8px ${DARK}, -2px -2px 6px ${LIGHT}`,
                  color: TEXT_M,
                  cursor: "not-allowed",
                } : submitPressed ? {
                  background: ACCENT,
                  boxShadow: `inset 3px 3px 9px rgba(0,0,0,0.24), inset -1px -1px 4px rgba(255,255,255,0.06), 0 2px 10px rgba(99,102,241,0.25)`,
                  color: "#fff",
                } : {
                  background: ACCENT,
                  boxShadow: `6px 6px 16px rgba(99,102,241,0.42), -3px -3px 8px ${LIGHT}, inset 0 1px 0 rgba(255,255,255,0.22), 0 0 0 1px rgba(99,102,241,0.12)`,
                  color: "#fff",
                }
              ),
            }}
          >
            {initial ? "Save Changes" : "Add Habit"}
          </motion.button>
        </div>

      </motion.div>
    </motion.div>
  );
};

// ─── Completion Popup ─────────────────────────────────────────────────────────

interface CompletionPopupProps {
  habit: Habit;
  onAnswer: (done: boolean) => void;
}

const CompletionPopup = ({ habit, onAnswer }: CompletionPopupProps) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-6"
  >
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 20 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className="w-full max-w-sm rounded-3xl bg-card shadow-2xl overflow-hidden"
    >
      {/* Top accent bar */}
      <div className="h-1.5 w-full" style={{ background: "linear-gradient(90deg, hsl(235 55% 28%), hsl(248 48% 38%))" }} />

      <div className="p-7 text-center">
        {/* Emoji */}
        <div className="w-16 h-16 rounded-2xl icon-emboss flex items-center justify-center text-3xl mx-auto mb-4">
          {habit.emoji}
        </div>

        {/* Question */}
        <p className="font-display text-xl text-foreground mb-1">{habit.name}</p>
        <p className="text-sm text-muted-foreground font-body mb-6">
          Your {habit.duration}-min session just ended.<br />Did you complete it?
        </p>

        {/* Buttons */}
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

// ─── Habit Card ───────────────────────────────────────────────────────────────

interface HabitCardProps {
  habit: Habit;
  index: number;
  onOpenPopup: () => void;
  onManualOverride: (status: "done" | "missed") => void;
  onEdit: () => void;
  onDelete: () => void;
}

const statusMeta: Record<HabitStatus, { label: string; color: string; bg: string; border: string }> = {
  pending:  { label: "Upcoming",  color: "text-muted-foreground",  bg: "bg-card/80",           border: "border-border" },
  active:   { label: "In progress", color: "text-primary",         bg: "bg-primary/5",          border: "border-primary/25" },
  asking:   { label: "Check in",  color: "text-amber-600",         bg: "bg-amber-50/80",        border: "border-amber-200" },
  done:     { label: "Done",      color: "text-accent",            bg: "bg-primary/5",          border: "border-primary/20" },
  missed:   { label: "Missed",    color: "text-muted-foreground",  bg: "bg-muted/40",           border: "border-border" },
};

const HabitCard = ({ habit, index, onOpenPopup, onManualOverride, onEdit, onDelete }: HabitCardProps) => {
  const [showActions, setShowActions] = useState(false);
  const meta = statusMeta[habit.status];
  const endTime = shiftTime(habit.scheduledTime, habit.duration);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, type: "spring", stiffness: 280, damping: 24 }}
    >
      {/* Card */}
      <div
        className="rounded-[20px] overflow-hidden transition-all duration-300"
        style={{
          background: habit.status === "done"
            ? "linear-gradient(135deg, #f0f4ff, #e8edff)"
            : habit.status === "missed"
            ? "linear-gradient(135deg, #f5f5f7, #eeeff4)"
            : habit.status === "active"
            ? "linear-gradient(135deg, #f0f4ff, #ebe8ff)"
            : habit.status === "asking"
            ? "linear-gradient(135deg, #fffbeb, #fff3cd)"
            : "linear-gradient(135deg, #ffffff, #f4f6ff)",
          boxShadow: habit.status === "done"
            ? "0 2px 12px rgba(99,102,241,0.10), 0 1px 3px rgba(99,102,241,0.08)"
            : "0 2px 12px rgba(30,40,80,0.07), 0 1px 3px rgba(30,40,80,0.05)",
          border: habit.status === "done"
            ? "1px solid rgba(99,102,241,0.15)"
            : habit.status === "asking"
            ? "1px solid rgba(251,191,36,0.3)"
            : habit.status === "active"
            ? "1px solid rgba(99,102,241,0.15)"
            : "1px solid rgba(200,205,225,0.5)",
        }}
      >
        <div className="p-4">
          {/* Main row */}
          <div className="flex items-center gap-3.5">

            {/* Emoji icon */}
            <div
              className="flex-shrink-0 flex items-center justify-center text-xl"
              style={{
                width: 48, height: 48, borderRadius: 16,
                background: habit.status === "done"
                  ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                  : habit.status === "missed"
                  ? "rgba(0,0,0,0.05)"
                  : habit.status === "active"
                  ? "linear-gradient(135deg, #818cf8, #6366f1)"
                  : "rgba(99,102,241,0.08)",
                boxShadow: (habit.status === "done" || habit.status === "active")
                  ? "0 4px 12px rgba(99,102,241,0.3)"
                  : "none",
              }}
            >
              {habit.status === "done"
                ? <Check style={{ width: 20, height: 20, color: "#fff" }} />
                : <span style={{ opacity: habit.status === "missed" ? 0.35 : 1 }}>{habit.emoji}</span>
              }
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <p className="font-body font-semibold text-sm truncate" style={{
                  color: habit.status === "done" ? "#4f46e5"
                    : habit.status === "missed" ? "#9098b8"
                    : "#1a1f3c",
                  textDecoration: habit.status === "missed" ? "line-through" : "none",
                }}>
                  {habit.name}
                </p>
                {/* Status chip */}
                {habit.status !== "pending" && (
                  <span className="flex-shrink-0 font-body font-semibold" style={{
                    fontSize: 10, letterSpacing: "0.04em",
                    padding: "2px 7px", borderRadius: 20,
                    background: habit.status === "done"    ? "rgba(99,102,241,0.12)"
                      : habit.status === "active"  ? "rgba(99,102,241,0.10)"
                      : habit.status === "asking"  ? "rgba(245,158,11,0.15)"
                      : "rgba(0,0,0,0.05)",
                    color: habit.status === "done"   ? "#4f46e5"
                      : habit.status === "active"  ? "#6366f1"
                      : habit.status === "asking"  ? "#b45309"
                      : "#9098b8",
                  }}>
                    {meta.label}
                  </span>
                )}
                {habit.answeredViaPopup && habit.manualChangeUsed && (
                  <span style={{ fontSize: 10, color: "#b0b8d0" }}>🔒</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-body flex items-center gap-1" style={{ fontSize: 11, color: "#9098b8" }}>
                  <Clock style={{ width: 11, height: 11 }} />{formatTime(habit.scheduledTime)}
                </span>
                <span className="font-body flex items-center gap-1" style={{ fontSize: 11, color: "#9098b8" }}>
                  <Timer style={{ width: 11, height: 11 }} />{habit.duration} min
                </span>
              </div>
            </div>

            {/* Right CTA */}
            {habit.status === "asking" ? (
              <motion.button
                whileTap={{ scale: 0.93 }}
                onClick={onOpenPopup}
                className="flex-shrink-0 font-body font-semibold text-white"
                style={{
                  fontSize: 12, padding: "7px 14px", borderRadius: 12,
                  background: "linear-gradient(135deg, #f59e0b, #f97316)",
                  boxShadow: "0 3px 10px rgba(245,158,11,0.35)",
                }}
              >
                Check in
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowActions((v) => !v)}
                style={{
                  width: 32, height: 32, borderRadius: 10, flexShrink: 0,
                  background: "rgba(99,102,241,0.07)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  border: "none",
                }}
              >
                <ChevronDown style={{
                  width: 15, height: 15, color: "#9098b8",
                  transform: showActions ? "rotate(180deg)" : "none",
                  transition: "transform 0.2s",
                }} />
              </motion.button>
            )}
          </div>

          {/* Manual override */}
          <AnimatePresence>
            {habit.answeredViaPopup && !habit.manualChangeUsed && (habit.status === "done" || habit.status === "missed") && (
              <motion.div
                initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 pt-3" style={{ borderTop: "1px solid rgba(200,205,225,0.5)" }}>
                  <p className="font-body text-center mb-2.5" style={{ fontSize: 11, color: "#9098b8" }}>
                    One edit available today
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onManualOverride("missed")}
                      disabled={habit.status === "missed"}
                      className="flex-1 font-body font-medium"
                      style={{
                        height: 36, borderRadius: 10, fontSize: 12,
                        background: habit.status === "missed" ? "rgba(0,0,0,0.03)" : "rgba(0,0,0,0.05)",
                        color: habit.status === "missed" ? "#c0c8de" : "#5a6080",
                        border: "1px solid rgba(200,205,225,0.6)",
                        cursor: habit.status === "missed" ? "not-allowed" : "pointer",
                      }}
                    >
                      Mark missed
                    </button>
                    <button
                      onClick={() => onManualOverride("done")}
                      disabled={habit.status === "done"}
                      className="flex-1 font-body font-semibold text-white"
                      style={{
                        height: 36, borderRadius: 10, fontSize: 12,
                        background: habit.status === "done"
                          ? "rgba(99,102,241,0.3)"
                          : "linear-gradient(135deg, #6366f1, #8b5cf6)",
                        boxShadow: habit.status === "done" ? "none" : "0 3px 10px rgba(99,102,241,0.3)",
                        cursor: habit.status === "done" ? "not-allowed" : "pointer",
                      }}
                    >
                      Mark done ✓
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Edit / Delete */}
          <AnimatePresence>
            {showActions && (
              <motion.div
                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="flex gap-2 mt-3 pt-3" style={{ borderTop: "1px solid rgba(200,205,225,0.5)" }}>
                  <button
                    onClick={() => { setShowActions(false); onEdit(); }}
                    className="flex-1 flex items-center justify-center gap-1.5 font-body"
                    style={{ height: 34, borderRadius: 10, fontSize: 12, background: "rgba(99,102,241,0.07)", color: "#5a6080" }}
                  >
                    <Pencil style={{ width: 13, height: 13 }} /> Edit
                  </button>
                  <button
                    onClick={() => { setShowActions(false); onDelete(); }}
                    className="flex-1 flex items-center justify-center gap-1.5 font-body"
                    style={{ height: 34, borderRadius: 10, fontSize: 12, background: "rgba(239,68,68,0.07)", color: "#ef4444" }}
                  >
                    <Trash2 style={{ width: 13, height: 13 }} /> Delete
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

const HabitTracker = () => {
  const [state, setState] = useState<StoredState>(() => maybeReset(loadState()));
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Habit | null>(null);
  const [showPraise, setShowPraise] = useState(false);
  const [calToast, setCalToast] = useState<string | null>(null);

  const showCalToast = (msg: string) => {
    setCalToast(msg);
    setTimeout(() => setCalToast(null), 4000);
  };

  const { habits } = state;
  const completedCount = habits.filter((h) => h.status === "done").length;
  const askingCount = habits.filter((h) => h.status === "asking").length;

  // Re-read state when HabitTimerGuard writes to localStorage
  useEffect(() => {
    const onUpdate = () => setState(maybeReset(loadState()));
    window.addEventListener("zen_habits_updated", onUpdate);
    return () => window.removeEventListener("zen_habits_updated", onUpdate);
  }, []);

  // Persist on every change + snapshot history
  useEffect(() => {
    persist(state);
    try {
      const today = todayStr();
      const histRaw = localStorage.getItem("zen_habits_history_v1");
      const history: Record<string, Record<string, boolean>> = histRaw ? JSON.parse(histRaw) : {};
      history[today] = Object.fromEntries(habits.map((h) => [h.id, h.status === "done"]));
      const keys = Object.keys(history).sort();
      if (keys.length > 30) keys.slice(0, keys.length - 30).forEach((k) => delete history[k]);
      localStorage.setItem("zen_habits_history_v1", JSON.stringify(history));
    } catch { /* ignore */ }
  }, [state]);

  // Request notification permission
  useEffect(() => { requestNotifPermission(); }, []);

  // Manual override: only allowed if answeredViaPopup && !manualChangeUsed
  const manualOverride = (id: string, newStatus: "done" | "missed") => {
    setState((prev) => {
      const updated = prev.habits.map((h) => {
        if (h.id !== id) return h;
        return { ...h, status: newStatus, manualChangeUsed: true };
      });
      return { ...prev, habits: updated };
    });
  };

  const addHabit = async (form: FormState) => {
    const habitId = crypto.randomUUID();
    const appleUid = form.calendarSync === "apple" ? (crypto.randomUUID() + "@zenfocus.app") : undefined;

    const h: Habit = {
      id: habitId, name: form.name.trim(), emoji: form.emoji,
      scheduledTime: form.scheduledTime, nudgeBefore: form.nudgeBefore,
      duration: form.duration, status: "pending", nudgeSent: false,
      answeredViaPopup: false, manualChangeUsed: false,
      calendarSync: form.calendarSync !== "none" ? form.calendarSync : undefined,
      calendarUid: appleUid,
    };

    setState((prev) => ({ ...prev, habits: [...prev.habits, h].slice(0, 4) }));
    setShowForm(false);

    if (form.calendarSync === "apple" && appleUid) {
      addToAppleCalendar(appleUid, h.name, h.emoji, h.scheduledTime, h.duration, h.nudgeBefore);
      showCalToast("📅 .ics downloaded — open it to add to Apple Calendar");
    } else if (form.calendarSync === "google") {
      try {
        const eventId = await createGoogleCalendarEvent(h.name, h.emoji, h.scheduledTime, h.duration, h.nudgeBefore);
        setState((prev) => ({
          ...prev,
          habits: prev.habits.map((hab) => hab.id === habitId ? { ...hab, calendarUid: eventId } : hab),
        }));
        showCalToast("🗓 Added to Google Calendar");
      } catch {
        showCalToast("❌ Could not sync to Google Calendar — check your Google account access");
      }
    }
  };

  const updateHabit = async (form: FormState) => {
    if (!editTarget) return;

    const appleUid = form.calendarSync === "apple"
      ? (editTarget.calendarUid ?? crypto.randomUUID() + "@zenfocus.app")
      : undefined;

    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === editTarget.id
          ? {
              ...h, name: form.name.trim(), emoji: form.emoji,
              scheduledTime: form.scheduledTime, nudgeBefore: form.nudgeBefore,
              duration: form.duration,
              calendarSync: form.calendarSync !== "none" ? form.calendarSync : undefined,
              calendarUid: appleUid,
            }
          : h
      ),
    }));
    setEditTarget(null);

    if (form.calendarSync === "apple" && appleUid) {
      updateAppleCalendarEvent(appleUid, form.name.trim(), form.emoji, form.scheduledTime, form.duration, form.nudgeBefore);
      showCalToast("📅 .ics downloaded — open it to update Apple Calendar");
    } else if (form.calendarSync === "google") {
      try {
        if (editTarget.calendarUid) {
          await updateGoogleCalendarEvent(editTarget.calendarUid, form.name.trim(), form.emoji, form.scheduledTime, form.duration, form.nudgeBefore);
        } else {
          // No event yet (e.g. provider just switched to google) — create one
          const eventId = await createGoogleCalendarEvent(form.name.trim(), form.emoji, form.scheduledTime, form.duration, form.nudgeBefore);
          setState((prev) => ({
            ...prev,
            habits: prev.habits.map((h) => h.id === editTarget.id ? { ...h, calendarUid: eventId } : h),
          }));
        }
        showCalToast("🗓 Google Calendar updated");
      } catch {
        showCalToast("❌ Could not update Google Calendar");
      }
    }
  };

  const deleteHabit = async (id: string) => {
    const habit = state.habits.find((h) => h.id === id);
    setState((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));

    if (!habit) return;
    if (habit.calendarSync === "apple" && habit.calendarUid) {
      removeFromAppleCalendar(habit.calendarUid, habit.name, habit.scheduledTime, habit.duration);
      showCalToast("📅 Cancel .ics downloaded — open it to remove from Apple Calendar");
    } else if (habit.calendarSync === "google" && habit.calendarUid) {
      try {
        await deleteGoogleCalendarEvent(habit.calendarUid);
        showCalToast("🗓 Removed from Google Calendar");
      } catch {
        showCalToast("❌ Could not remove from Google Calendar");
      }
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen max-w-md mx-auto pb-28" style={{ background: "hsl(var(--background))" }}>

      {/* Calendar toast */}
      <AnimatePresence>
        {calToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-4 left-0 right-0 z-[70] flex justify-center px-5 pointer-events-none"
          >
            <div
              className="flex items-center gap-2 font-body text-sm font-medium px-4 py-3 rounded-2xl shadow-lg"
              style={{
                background: "linear-gradient(135deg, #1a1f3c, #2d3260)",
                color: "#e8eaff",
                border: "1px solid rgba(99,102,241,0.3)",
                maxWidth: 360,
              }}
            >
              {calToast}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="px-6 pt-10 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-body text-xs font-semibold tracking-widest uppercase mb-1" style={{ color: "#9098b8", letterSpacing: "0.12em" }}>
              Daily Ritual
            </p>
            <h1 className="font-display text-[26px] leading-tight" style={{ color: "hsl(var(--foreground))" }}>
              Habit Tracker
            </h1>
          </div>
          {habits.length < 4 && (
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => setShowForm(true)}
              className="flex items-center gap-1.5 font-body font-semibold"
              style={{
                marginTop: 4,
                fontSize: 13,
                color: "#6366f1",
                padding: "8px 14px",
                borderRadius: 14,
                background: "rgba(99,102,241,0.09)",
                border: "1px solid rgba(99,102,241,0.18)",
              }}
            >
              <Plus style={{ width: 14, height: 14 }} />
              Add habit
            </motion.button>
          )}
        </div>

        {/* Progress summary */}
        {habits.length > 0 && (
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="font-body text-xs" style={{ color: "#9098b8" }}>
                {completedCount} of {habits.length} completed today
              </span>
              <span className="font-body text-xs font-semibold" style={{ color: "#6366f1" }}>
                {Math.round((completedCount / habits.length) * 100)}%
              </span>
            </div>
            <div style={{ height: 4, borderRadius: 99, background: "rgba(99,102,241,0.1)", overflow: "hidden" }}>
              <motion.div
                style={{ height: "100%", borderRadius: 99, background: "linear-gradient(90deg, #6366f1, #8b5cf6)" }}
                initial={{ width: 0 }}
                animate={{ width: `${(completedCount / habits.length) * 100}%` }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Check-in banner */}
      <AnimatePresence>
        {askingCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className="mx-5 mb-3 flex items-center gap-3"
            style={{
              padding: "12px 16px",
              borderRadius: 16,
              background: "linear-gradient(135deg, rgba(245,158,11,0.1), rgba(249,115,22,0.07))",
              border: "1px solid rgba(245,158,11,0.25)",
            }}
          >
            <span style={{ fontSize: 18 }}>⏱</span>
            <p className="font-body text-xs font-medium" style={{ color: "#92400e" }}>
              {askingCount} habit{askingCount > 1 ? "s" : ""} waiting for check-in
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cards */}
      <div className="px-5 space-y-3">
        {habits.map((habit, i) => (
          <HabitCard
            key={habit.id}
            habit={habit}
            index={i}
            onOpenPopup={() => window.dispatchEvent(new CustomEvent("zen_habits_open_popup", { detail: habit.id }))}
            onManualOverride={(status) => manualOverride(habit.id, status)}
            onEdit={() => setEditTarget(habit)}
            onDelete={() => deleteHabit(habit.id)}
          />
        ))}

        {/* Empty state */}
        {habits.length === 0 && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-center py-14 px-6">
            <div
              style={{
                width: 72, height: 72, borderRadius: 22, margin: "0 auto 20px",
                background: "linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.08))",
                border: "1px solid rgba(99,102,241,0.15)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 32,
              }}
            >
              🎯
            </div>
            <p className="font-display text-xl mb-2" style={{ color: "hsl(var(--foreground))" }}>No habits yet</p>
            <p className="font-body text-sm mb-7" style={{ color: "#9098b8", lineHeight: 1.6 }}>
              Add up to 4 daily habits. Set a time,<br />a nudge reminder, and session length.
            </p>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => setShowForm(true)}
              className="font-body font-semibold text-white"
              style={{
                padding: "13px 32px", borderRadius: 16, fontSize: 14,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                boxShadow: "0 6px 20px rgba(99,102,241,0.35)",
              }}
            >
              Add your first habit
            </motion.button>
          </motion.div>
        )}

        {/* Add more */}
        {habits.length > 0 && habits.length < 4 && (
          <motion.button
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowForm(true)}
            className="w-full font-body flex items-center justify-center gap-2"
            style={{
              padding: "15px 0", borderRadius: 18, fontSize: 13,
              border: "1.5px dashed rgba(99,102,241,0.25)",
              color: "#9098b8",
              background: "rgba(99,102,241,0.03)",
            }}
          >
            <Plus style={{ width: 14, height: 14 }} />
            Add habit · {habits.length}/4
          </motion.button>
        )}

        {/* All done praise */}
        <AnimatePresence>
          {showPraise && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="text-center py-6">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}
                style={{
                  width: 56, height: 56, borderRadius: 99, margin: "0 auto 12px",
                  background: "linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.1))",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 24,
                }}
              >
                ✦
              </motion.div>
              <p className="font-display text-lg" style={{ color: "hsl(var(--foreground))" }}>All habits logged today.</p>
              <p className="font-body text-xs mt-1" style={{ color: "#9098b8" }}>Every rep builds the identity.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Notification hint */}
      {habits.length > 0 && typeof Notification !== "undefined" && Notification.permission === "default" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="mx-5 mt-5 flex items-start gap-3"
          style={{
            padding: "14px 16px", borderRadius: 16,
            background: "rgba(99,102,241,0.05)",
            border: "1px solid rgba(99,102,241,0.12)",
          }}
        >
          <Bell style={{ width: 15, height: 15, color: "#6366f1", marginTop: 1, flexShrink: 0 }} />
          <div>
            <p className="font-body text-xs font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              Enable notifications
            </p>
            <p className="font-body mt-0.5" style={{ fontSize: 11, color: "#9098b8", lineHeight: 1.5 }}>
              Get nudged before each habit and reminded to check in.
            </p>
            <button
              onClick={requestNotifPermission}
              className="font-body font-semibold"
              style={{ fontSize: 11, color: "#6366f1", marginTop: 6 }}
            >
              Enable →
            </button>
          </div>
        </motion.div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {showForm && <HabitForm onSave={addHabit} onCancel={() => setShowForm(false)} />}
        {editTarget && <HabitForm initial={editTarget} onSave={updateHabit} onCancel={() => setEditTarget(null)} />}
      </AnimatePresence>
    </div>
  );
};

export default HabitTracker;
