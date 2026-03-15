import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Flame, TrendingUp, Clock, ChevronLeft, ChevronRight, Check, CheckSquare, Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useAuth } from "@/lib/auth-context";
import { useNavigate } from "react-router-dom";
import { useHomeStats } from "@/hooks/use-home-stats";
import AttentionLadder from "@/components/AttentionLadder";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

// ─── Habit types (mirrors HabitTracker storage) ───────────────────────────────
type HabitStatus = "pending" | "active" | "asking" | "done" | "missed";

interface StoredHabit {
  id: string;
  name: string;
  emoji: string;
  scheduledTime: string;
  duration: number;
  status?: HabitStatus;
  completed?: boolean;  // legacy
  nudgeSent: boolean;
}
interface HabitStoredState {
  habits: StoredHabit[];
  lastResetDate: string;
}

const HABIT_KEY = "zen_habits_v1";
const HABIT_HISTORY_KEY = "zen_habits_history_v1"; // { [dateStr]: { [id]: boolean } }

function todayStr() { return new Date().toISOString().split("T")[0]; }

function loadHabits(): { habits: StoredHabit[]; isToday: boolean } {
  try {
    const raw = localStorage.getItem(HABIT_KEY);
    if (!raw) return { habits: [], isToday: true };
    const state = JSON.parse(raw) as HabitStoredState;
    return { habits: state.habits, isToday: state.lastResetDate === todayStr() };
  } catch { return { habits: [], isToday: true }; }
}

function saveHabits(habits: StoredHabit[]) {
  try {
    const raw = localStorage.getItem(HABIT_KEY);
    const state: HabitStoredState = raw ? JSON.parse(raw) : { habits: [], lastResetDate: todayStr() };
    state.habits = habits;
    localStorage.setItem(HABIT_KEY, JSON.stringify(state));
  } catch { /* ignore */ }
}

function isHabitDone(h: StoredHabit) { return h.status === "done" || h.completed === true; }

// Persist today's completions into history whenever they change
function snapshotHistory(habits: StoredHabit[]) {
  try {
    const today = todayStr();
    const raw = localStorage.getItem(HABIT_HISTORY_KEY);
    const history: Record<string, Record<string, boolean>> = raw ? JSON.parse(raw) : {};
    history[today] = Object.fromEntries(habits.map((h) => [h.id, isHabitDone(h)]));
    const keys = Object.keys(history).sort();
    if (keys.length > 30) keys.slice(0, keys.length - 30).forEach((k) => delete history[k]);
    localStorage.setItem(HABIT_HISTORY_KEY, JSON.stringify(history));
  } catch { /* ignore */ }
}

// Build 7-day grid: [{date, label, completions: [{id,name,emoji,done}]}]
function buildWeekGrid(habits: StoredHabit[]) {
  try {
    const raw = localStorage.getItem(HABIT_HISTORY_KEY);
    const history: Record<string, Record<string, boolean>> = raw ? JSON.parse(raw) : {};
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const dayData = history[dateStr] ?? {};
      const label = i === 0 ? "Today" : d.toLocaleDateString("en", { weekday: "short" });
      days.push({
        date: dateStr,
        label,
        isToday: i === 0,
        completions: habits.map((h) => ({ id: h.id, name: h.name, emoji: h.emoji, done: dayData[h.id] ?? false })),
        rate: habits.length ? habits.filter((h) => dayData[h.id]).length / habits.length : 0,
      });
    }
    return days;
  } catch { return []; }
}

const DAILY_WINDOW = 7;
const WEEKLY_WINDOW = 6;


function formatFocusMinutes(mins: number) {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 } };

interface DailyPoint  { label: string; date: string; score: number }
interface WeeklyPoint { label: string; week: string; score: number; focus_minutes: number }

interface ProgressData {
  daily: DailyPoint[];
  weekly: WeeklyPoint[];
  focus_minutes_this_week: number;
  streak: number;
  current_level: number;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-lg">
      <p className="text-[10px] text-muted-foreground font-body mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-foreground font-body">{payload[0].value} pts</p>
    </div>
  );
};

const Progress = () => {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"daily" | "weekly">("daily");
  const [data, setData] = useState<ProgressData | null>(null);
  const [offset, setOffset] = useState(0); // 0 = most recent window
  const dragStartX = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Habit state
  const [habits, setHabits] = useState<StoredHabit[]>(() => loadHabits().habits);
  const weekGrid = buildWeekGrid(habits);

  // Sync habit toggles back to localStorage + snapshot history
  useEffect(() => {
    saveHabits(habits);
    snapshotHistory(habits);
  }, [habits]);

  // Re-read habits when HabitTimerGuard updates them or page gains focus
  useEffect(() => {
    const refresh = () => setHabits(loadHabits().habits);
    window.addEventListener("zen_habits_updated", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("zen_habits_updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    const token = session?.access_token;
    if (!token) return;
    fetch(`${API_URL}/users/progress`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d) setData(d); })
      .catch(() => {});
  }, [session]);

  // When mode changes, reset offset to show most recent
  useEffect(() => { setOffset(0); }, [mode]);

  const rawPoints = mode === "daily"
    ? (data?.daily ?? [])
    : (data?.weekly ?? []);

  const windowSize = mode === "daily" ? DAILY_WINDOW : WEEKLY_WINDOW;
  const maxOffset = Math.max(0, rawPoints.length - windowSize);

  // offset=0 → most recent window; offset=maxOffset → oldest window
  const startIdx = Math.max(0, rawPoints.length - windowSize - offset);
  const endIdx   = Math.max(windowSize, rawPoints.length - offset);
  const visible  = rawPoints.slice(startIdx, endIdx);

  const canGoOlder  = offset < maxOffset;
  const canGoNewer  = offset > 0;

  const goOlder  = useCallback(() => setOffset((o) => Math.min(o + 1, maxOffset)), [maxOffset]);
  const goNewer  = useCallback(() => setOffset((o) => Math.max(o - 1, 0)), []);

  // Touch/swipe handlers
  const onTouchStart = (e: React.TouchEvent) => { dragStartX.current = e.touches[0].clientX; };
  const onTouchEnd   = (e: React.TouchEvent) => {
    if (dragStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) < 30) return;
    if (dx < 0) goOlder();   // swipe left → see older data
    else         goNewer();  // swipe right → see newer data
  };

  const { stats: homeStats } = useHomeStats();

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto pb-28">
      <div className="px-6 pt-8 pb-2">
        <h1 className="font-display text-2xl text-foreground">Your Progress</h1>
        <p className="text-muted-foreground text-sm font-body mt-1">Long-term discipline growth</p>
      </div>

      <div className="px-5 space-y-5 mt-4">
        {/* Chart card */}
        <motion.div {...fadeUp} transition={{ delay: 0.1 }}>
          <Card className="border-border bg-card/80 shadow-card overflow-hidden">
            <CardContent className="p-5">
              {/* Header row */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  <h3 className="font-display text-base text-foreground">Attention Score</h3>
                </div>

                {/* Daily / Weekly toggle */}
                <div className="flex rounded-xl overflow-hidden border border-border">
                  {(["daily", "weekly"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      className={`px-3 py-1 text-xs font-body font-medium transition-colors ${
                        mode === m
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-muted-foreground active:text-foreground"
                      }`}
                    >
                      {m === "daily" ? "Daily" : "Weekly"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Chart + swipe area */}
              <div
                ref={containerRef}
                className="h-44 select-none"
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
              >
                {visible.length === 0 ? (
                  <div className="h-full flex items-center justify-center">
                    <p className="text-muted-foreground text-sm font-body">No data yet — complete a session!</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={visible} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                      <defs>
                        <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="hsl(235 55% 28%)" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="hsl(235 55% 28%)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(235 15% 90%)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: "hsl(235 15% 50%)" }}
                        axisLine={false}
                        tickLine={false}
                        interval={0}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 10, fill: "hsl(235 15% 50%)" }}
                        axisLine={false}
                        tickLine={false}
                        ticks={[0, 25, 50, 75, 100]}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="hsl(235 55% 28%)"
                        strokeWidth={2}
                        fill="url(#scoreGrad)"
                        dot={{ r: 3, fill: "hsl(235 55% 28%)", strokeWidth: 0 }}
                        activeDot={{ r: 5 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Pan controls */}
              <div className="flex items-center justify-between mt-3">
                <button
                  onClick={goOlder}
                  disabled={!canGoOlder}
                  className={`flex items-center gap-1 text-xs font-body transition-opacity ${
                    canGoOlder ? "text-muted-foreground active:text-foreground" : "opacity-25 pointer-events-none"
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Older
                </button>

                <p className="text-[10px] text-muted-foreground font-body">
                  {rawPoints.length > 0
                    ? `${startIdx + 1}–${Math.min(endIdx, rawPoints.length)} of ${rawPoints.length}`
                    : ""}
                </p>

                <button
                  onClick={goNewer}
                  disabled={!canGoNewer}
                  className={`flex items-center gap-1 text-xs font-body transition-opacity ${
                    canGoNewer ? "text-muted-foreground active:text-foreground" : "opacity-25 pointer-events-none"
                  }`}
                >
                  Newer
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Stats row */}
        <motion.div {...fadeUp} transition={{ delay: 0.2 }} className="grid grid-cols-2 gap-4">
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5 text-center">
              <Clock className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-xs text-muted-foreground font-body">Focus This Week</p>
              <p className="font-display text-2xl text-foreground mt-1">
                {data ? formatFocusMinutes(data.focus_minutes_this_week) : "—"}
              </p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5 text-center">
              <Flame className="w-5 h-5 text-accent mx-auto mb-2" />
              <p className="text-xs text-muted-foreground font-body">Focus Streak</p>
              <p className="font-display text-2xl text-foreground mt-1">
                {data != null ? `${data.streak} ${data.streak === 1 ? "day" : "days"}` : "—"}
              </p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Attention Ladder — same component and data source as home page */}
        <motion.div {...fadeUp} transition={{ delay: 0.3 }}>
          <AttentionLadder
            tasks={homeStats.ladderTasks}
            tasksDoneToday={homeStats.tasksDoneToday}
            streak={homeStats.streak}
          />
        </motion.div>

        {/* ── Today's Habits ───────────────────────────────────────────────── */}
        <motion.div {...fadeUp} transition={{ delay: 0.38 }}>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <CheckSquare className="w-4 h-4 text-primary" />
                <h3 className="font-display text-base text-foreground">Today's Habits</h3>
                {habits.length > 0 && (
                  <span className="ml-auto text-xs font-body font-semibold text-primary">
                    {habits.filter(isHabitDone).length} / {habits.length}
                  </span>
                )}
              </div>

              {habits.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-sm text-muted-foreground font-body mb-3">No habits set up yet.</p>
                  <button
                    onClick={() => navigate("/habits")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary/10 text-primary text-xs font-body font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add habits
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {habits.map((habit) => {
                    const done = isHabitDone(habit);
                    const missed = habit.status === "missed";
                    const asking = habit.status === "asking";
                    const locked = done || missed; // no interaction allowed

                    const handleClick = () => {
                      if (locked) return;
                      if (asking) {
                        window.dispatchEvent(new CustomEvent("zen_habits_open_popup", { detail: habit.id }));
                      }
                    };

                    return (
                      <div
                        key={habit.id}
                        onClick={handleClick}
                        className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all duration-200 text-left ${
                          done    ? "bg-primary/8 border border-primary/20" :
                          missed  ? "bg-muted/40 border border-transparent opacity-60" :
                          asking  ? "bg-amber-50/60 border border-amber-200/60 cursor-pointer" :
                          "bg-muted/50 border border-transparent"
                        }`}
                        style={{ cursor: locked ? "default" : asking ? "pointer" : "default" }}
                      >
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0 transition-all duration-200 ${
                          done ? "icon-emboss-accent" : "icon-emboss"
                        }`}>
                          {done ? <Check className="w-4 h-4 text-accent" /> : habit.emoji}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-body font-medium truncate ${
                            done   ? "text-primary" :
                            missed ? "text-muted-foreground line-through" :
                            "text-foreground"
                          }`}>
                            {habit.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground font-body">{habit.duration} min · {habit.scheduledTime}</p>
                        </div>
                        {done && (
                          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
                            className="text-xs font-body font-semibold text-accent flex-shrink-0">Done</motion.span>
                        )}
                        {missed && (
                          <span className="text-[11px] font-body text-muted-foreground flex-shrink-0">Missed</span>
                        )}
                        {asking && (
                          <span className="text-[11px] font-body font-semibold text-amber-600 flex-shrink-0">Check in →</span>
                        )}
                      </div>
                    );
                  })}
                  <button
                    onClick={() => navigate("/habits")}
                    className="w-full text-center text-[11px] text-muted-foreground font-body pt-1"
                  >
                    Manage habits →
                  </button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* ── 7-Day Habit History ──────────────────────────────────────────── */}
        {habits.length > 0 && (
          <motion.div {...fadeUp} transition={{ delay: 0.44 }}>
            <Card className="border-border bg-card/80 shadow-card">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Flame className="w-4 h-4 text-accent" />
                  <h3 className="font-display text-base text-foreground">Habit History</h3>
                  <span className="ml-auto text-[10px] font-body text-muted-foreground uppercase tracking-wide">7 days</span>
                </div>

                {/* Day columns */}
                <div className="flex gap-1.5 mb-3">
                  {weekGrid.map((day) => (
                    <div key={day.date} className="flex-1 flex flex-col items-center gap-1">
                      <span className={`text-[10px] font-body font-medium ${day.isToday ? "text-primary" : "text-muted-foreground"}`}>
                        {day.label}
                      </span>
                      <div className="flex flex-col gap-1 w-full">
                        {day.completions.map((c) => (
                          <div
                            key={c.id}
                            title={c.name}
                            className={`h-5 rounded-md flex items-center justify-center text-[10px] transition-all ${
                              c.done ? "bg-primary/70" : "bg-muted/80"
                            }`}
                          >
                            {c.done ? "✓" : ""}
                          </div>
                        ))}
                      </div>
                      {/* Completion rate bar */}
                      <div className="w-full h-1 rounded-full bg-muted overflow-hidden mt-0.5">
                        <div
                          className="h-full rounded-full bg-primary/60"
                          style={{ width: `${day.rate * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Legend */}
                <div className="flex flex-wrap gap-3 pt-2 border-t border-border">
                  {habits.map((h) => (
                    <div key={h.id} className="flex items-center gap-1">
                      <span className="text-sm">{h.emoji}</span>
                      <span className="text-[10px] text-muted-foreground font-body">{h.name}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default Progress;
