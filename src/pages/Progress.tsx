import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Flame, TrendingUp, Clock, Award, ChevronLeft, ChevronRight, Check, Lock } from "lucide-react";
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

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

const DAILY_WINDOW = 7;
const WEEKLY_WINDOW = 6;

const LADDER_LEVELS = [
  { level: 1, label: "30 sec focus" },
  { level: 2, label: "1 min breathing" },
  { level: 3, label: "2 min reading" },
  { level: 4, label: "3 min sustained focus" },
  { level: 5, label: "5 min deep reading" },
];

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
  const [mode, setMode] = useState<"daily" | "weekly">("daily");
  const [data, setData] = useState<ProgressData | null>(null);
  const [offset, setOffset] = useState(0); // 0 = most recent window
  const dragStartX = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const currentLevel = data?.current_level ?? 1;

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

        {/* Attention Ladder */}
        <motion.div {...fadeUp} transition={{ delay: 0.3 }}>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <Award className="w-4 h-4 text-accent" />
                <h3 className="font-display text-base text-foreground">Attention Ladder</h3>
                <span className="ml-auto text-[10px] font-body text-muted-foreground uppercase tracking-wide">
                  Level {currentLevel}
                </span>
              </div>
              <div className="space-y-2.5">
                {LADDER_LEVELS.map((lvl) => {
                  const unlocked = lvl.level < currentLevel;
                  const current  = lvl.level === currentLevel;
                  return (
                    <div key={lvl.level} className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-body font-semibold ${
                          current
                            ? "text-white"
                            : unlocked
                            ? "bg-accent/20 text-accent"
                            : "bg-muted text-muted-foreground"
                        }`}
                        style={current ? {
                          background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
                        } : undefined}
                      >
                        {!unlocked && !current
                          ? <Lock className="w-3 h-3" />
                          : unlocked
                          ? <Check className="w-3.5 h-3.5" />
                          : <span>{lvl.level}</span>}
                      </div>
                      <span className={`text-sm font-body flex-1 ${
                        current ? "text-foreground font-semibold" : unlocked ? "text-foreground" : "text-muted-foreground"
                      }`}>
                        {lvl.label}
                      </span>
                      {current && (
                        <span className="text-[10px] font-body font-semibold uppercase tracking-wide text-primary">
                          Active
                        </span>
                      )}
                      {unlocked && (
                        <span className="text-accent text-xs">✓</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default Progress;
