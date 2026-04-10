import React, { useEffect, useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop, Line, Text as SvgText } from "react-native-svg";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { loadHabitHistory, loadHabits } from "@/lib/habits-storage";
import { useHomeStats } from "@/hooks/use-home-stats";

interface ProgressData {
  daily: { label: string; score: number }[];
  weekly: { label: string; score: number; focus_minutes: number }[];
  focus_minutes_this_week: number;
  streak: number;
  current_level: number;
}

function formatFocusMinutes(mins: number) {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function last7Days() {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split("T")[0]);
  }
  return days;
}

const DAY_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Simple SVG area chart
function AreaChart({ data, width = 300, height = 150 }: { data: { label: string; score: number }[]; width?: number; height?: number }) {
  const hasRealData = data.some((d) => d.score > 0);

  if (!data.length || !hasRealData) {
    return (
      <View style={{ height, alignItems: "center", justifyContent: "center", gap: 6 }}>
        <Text style={{ fontSize: 28 }}>🧘</Text>
        <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 13, color: "#6D6B80", textAlign: "center" }}>
          Complete habits to see your score
        </Text>
      </View>
    );
  }

  const padL = 28, padR = 8, padT = 12, padB = 24;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const maxVal = 100;
  const n = data.length;
  const xStep = n > 1 ? chartW / (n - 1) : chartW;

  const pts = data.map((d, i) => ({
    x: padL + i * xStep,
    y: padT + chartH - (d.score / maxVal) * chartH,
    score: d.score,
  }));

  const pathD = pts.reduce((acc, p, i) => acc + (i === 0 ? `M ${p.x} ${p.y}` : ` L ${p.x} ${p.y}`), "");
  const areaD = pathD + ` L ${pts[pts.length - 1].x} ${padT + chartH} L ${pts[0].x} ${padT + chartH} Z`;

  return (
    <Svg width={width} height={height}>
      <Defs>
        <SvgGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#5B5BD6" stopOpacity={0.25} />
          <Stop offset="100%" stopColor="#5B5BD6" stopOpacity={0.02} />
        </SvgGradient>
      </Defs>
      {/* Grid lines */}
      {[0, 50, 100].map((v) => {
        const y = padT + chartH - (v / maxVal) * chartH;
        return (
          <React.Fragment key={v}>
            <Line x1={padL} y1={y} x2={padL + chartW} y2={y} stroke="rgba(0,0,0,0.07)" strokeWidth={1} />
            <SvgText x={padL - 4} y={y + 4} fontSize={9} fill="#9D9BAE" textAnchor="end">{v}</SvgText>
          </React.Fragment>
        );
      })}
      {/* Area fill */}
      <Path d={areaD} fill="url(#scoreGrad)" />
      {/* Line */}
      <Path d={pathD} fill="none" stroke="#5B5BD6" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {/* Dots + labels */}
      {pts.map((p, i) => (
        <React.Fragment key={i}>
          <SvgText x={p.x} y={padT + chartH + 14} fontSize={9} fill="#9D9BAE" textAnchor="middle">
            {data[i].label}
          </SvgText>
          {p.score > 0 && (
            <>
              <Path d={`M ${p.x} ${p.y} m -5 0 a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0`} fill="#F5F0E8" />
              <Path d={`M ${p.x} ${p.y} m -4 0 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0`} fill="#5B5BD6" />
            </>
          )}
        </React.Fragment>
      ))}
    </Svg>
  );
}

export default function ProgressScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"daily" | "weekly">("daily");
  const [data, setData] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(false);
  const [habitHistory, setHabitHistory] = useState<Record<string, Record<string, boolean>>>({});
  const [habitMeta, setHabitMeta] = useState<{ id: string; name: string; emoji: string }[]>([]);
  const { stats: homeStats, refetch } = useHomeStats();

  useFocusEffect(useCallback(() => { refetch(); }, []));

  // Load local habit history immediately — chart renders from this right away
  useEffect(() => {
    Promise.all([loadHabitHistory(), loadHabits()]).then(([history, habitsState]) => {
      setHabitHistory(history);
      setHabitMeta(habitsState.habits.map((h) => ({ id: h.id, name: h.name, emoji: h.emoji })));

      const days = last7Days();

      // Daily: habit completion rate per day → score 0–100
      const daily = days.map((d) => {
        const completions = Object.values(history[d] ?? {});
        const score = completions.length
          ? Math.round((completions.filter(Boolean).length / completions.length) * 100)
          : 0;
        const dow = new Date(d + "T12:00:00").getDay();
        return { label: DAY_ABBR[dow], score };
      });

      // Weekly: last 4 weeks, each week's average score
      const weekly = Array.from({ length: 4 }, (_, i) => {
        const weekDays = Array.from({ length: 7 }, (__, j) => {
          const d = new Date();
          d.setDate(d.getDate() - (3 - i) * 7 - (6 - j));
          return d.toISOString().split("T")[0];
        });
        const scores = weekDays.map((d) => {
          const c = Object.values(history[d] ?? {});
          return c.length ? (c.filter(Boolean).length / c.length) * 100 : 0;
        });
        const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
        return { label: `W${i + 1}`, score: avg, focus_minutes: 0 };
      });

      setData((prev) => prev ?? {
        daily,
        weekly,
        focus_minutes_this_week: 0,
        streak: 0,
        current_level: 1,
      });
    });
  }, []);

  // Try backend for richer data (streak, focus minutes) — non-blocking
  useEffect(() => {
    if (!session?.access_token) return;
    apiFetch("/progress/stats", session.access_token)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (d) setData((prev) => prev ? {
          ...prev,
          streak: d.streak_days ?? prev.streak,
          focus_minutes_this_week: d.total_focus_minutes ?? prev.focus_minutes_this_week,
        } : prev);
      })
      .catch(() => {});
  }, [session]);

  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = screenWidth - 40; // 20px margin each side
  const chartWidth = cardWidth - 40; // 20px padding each side

  const rawPoints = mode === "daily" ? (data?.daily ?? []) : (data?.weekly ?? []);

  const days = last7Days();
  const habitIds = Array.from(new Set(days.flatMap((d) => Object.keys(habitHistory[d] ?? {}))));
  const { ladderTasks, tasksDoneToday, streak: homeStreak, ladderCompleteToday } = homeStats;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8F6F3" }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 28, paddingBottom: 8 }}>
          <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 11, color: "#6D6B80", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>
            Your Journey
          </Text>
          <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 32, color: "#171534" }}>
            Progress
          </Text>
          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: "#6D6B80", marginTop: 2 }}>
            Long-term discipline growth
          </Text>
        </View>

        {/* Attention Score Chart */}
        <View style={{
          marginHorizontal: 20, marginTop: 20, marginBottom: 16,
          backgroundColor: "#F5F0E8", borderRadius: 20, padding: 20,
          shadowColor: "#171534", shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.12, shadowRadius: 8, elevation: 6,
        }}>
          {/* Header row */}
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 4 }}>
            <View>
              <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "#9D9BAE", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 2 }}>
                Attention Score
              </Text>
              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 36, color: "#171534", lineHeight: 40 }}>
                {rawPoints.length ? rawPoints[rawPoints.length - 1].score : 0}
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 16, color: "#9D9BAE" }}>/100</Text>
              </Text>
            </View>
            {/* Toggle */}
            <View style={{ flexDirection: "row", backgroundColor: "#EAE3DA", borderRadius: 10, padding: 3, marginTop: 4 }}>
              {(["daily", "weekly"] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setMode(m)}
                  style={{
                    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8,
                    backgroundColor: mode === m ? "#F5F0E8" : "transparent",
                    shadowColor: mode === m ? "#171534" : "transparent",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: mode === m ? 0.1 : 0,
                    shadowRadius: 2, elevation: mode === m ? 2 : 0,
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: mode === m ? "#171534" : "#9D9BAE" }}>
                    {m === "daily" ? "Daily" : "Weekly"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Chart */}
          {loading ? (
            <View style={{ height: 150, alignItems: "center", justifyContent: "center" }}>
              <ActivityIndicator color="#5B5BD6" />
            </View>
          ) : (
            <AreaChart data={rawPoints} width={chartWidth} height={150} />
          )}
        </View>

        {/* Stats row */}
        <View style={{ paddingHorizontal: 20, flexDirection: "row", gap: 12, marginBottom: 20 }}>
          <View style={{
            flex: 1, backgroundColor: "#F5F0E8", borderRadius: 20, padding: 20, alignItems: "center",
            shadowColor: "#171534", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
          }}>
            <Feather name="clock" size={20} color="#221B6B" style={{ marginBottom: 6 }} />
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "#6D6B80", marginBottom: 4 }}>
              Focus This Week
            </Text>
            <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 26, color: "#171534" }}>
              {data ? formatFocusMinutes(data.focus_minutes_this_week) : "—"}
            </Text>
          </View>
          <View style={{
            flex: 1, backgroundColor: "#F5F0E8", borderRadius: 20, padding: 20, alignItems: "center",
            shadowColor: "#171534", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
          }}>
            <Feather name="zap" size={20} color="#C59B35" style={{ marginBottom: 6 }} />
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "#6D6B80", marginBottom: 4 }}>
              Focus Streak
            </Text>
            <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 26, color: "#171534" }}>
              {`${data?.streak ?? homeStreak}d`}
            </Text>
          </View>
        </View>

        {/* Attention Ladder */}
        <View style={{
          marginHorizontal: 20, marginBottom: 16,
          backgroundColor: "#F5F0E8", borderRadius: 20, padding: 20,
          shadowColor: "#171534", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
        }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 16 }}>
            <View>
              <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "#6D6B80", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 3 }}>
                Attention Ladder
              </Text>
              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 22, color: "#171534" }}>
                {ladderCompleteToday ? "All Done!" : `Task ${tasksDoneToday + 1} of ${ladderTasks.length}`}
              </Text>
            </View>
            {ladderCompleteToday ? (
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: "#C59B35" }}>Day complete ✦</Text>
            ) : ladderTasks[tasksDoneToday + 1] ? (
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "#6D6B80", textTransform: "uppercase", letterSpacing: 1 }}>Next up</Text>
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: "#C59B35", marginTop: 2 }}>{ladderTasks[tasksDoneToday + 1]?.label}</Text>
              </View>
            ) : null}
          </View>

          {/* Progress strip */}
          <View style={{ flexDirection: "row", gap: 5, marginBottom: 16 }}>
            {ladderTasks.map((_, i) => (
              <View key={i} style={{
                flex: 1, height: 6, borderRadius: 3,
                backgroundColor: i < tasksDoneToday ? "rgba(59,59,143,0.3)" : i === tasksDoneToday ? "#C59B35" : "#EAE3DA",
              }} />
            ))}
          </View>

          {/* Task rows reversed */}
          {[...ladderTasks].reverse().map((task, i) => {
            const idx = ladderTasks.length - 1 - i;
            const isDone = idx < tasksDoneToday;
            const isActive = idx === tasksDoneToday;
            return (
              <View key={task.level} style={{
                flexDirection: "row", alignItems: "center", gap: 14,
                borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 6,
                backgroundColor: isActive ? "#221B6B" : isDone ? "#FDFAF4" : "#F5F0E8",
                borderWidth: isDone ? 1 : 0,
                borderColor: isDone ? "#E8D49A" : "transparent",
                shadowColor: isActive ? "#221B6B" : isDone ? "#C59B35" : "#171534",
                shadowOffset: { width: 0, height: isActive ? 4 : isDone ? 2 : 1 },
                shadowOpacity: isActive ? 0.28 : isDone ? 0.10 : 0.04,
                shadowRadius: isActive ? 12 : isDone ? 8 : 4,
                elevation: isActive ? 6 : isDone ? 3 : 1,
              }}>
                {/* Icon circle */}
                <View style={{
                  width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center",
                  backgroundColor: isActive ? "rgba(255,255,255,0.2)" : isDone ? "#C59B35" : "rgba(109,107,128,0.12)",
                  shadowColor: isDone ? "#C59B35" : "transparent",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: isDone ? 0.35 : 0,
                  shadowRadius: isDone ? 6 : 0,
                  elevation: isDone ? 3 : 0,
                }}>
                  {isDone
                    ? <Feather name="check" size={14} color="#FFFFFF" />
                    : isActive
                    ? <Text style={{ fontSize: 12, color: "#FFFFFF", fontFamily: "DMSans_600SemiBold" }}>{String(task.level)}</Text>
                    : <Feather name="lock" size={13} color="#6D6B80" />}
                </View>

                <Text style={{
                  flex: 1,
                  fontFamily: isDone ? "DMSans_500Medium" : isActive ? "DMSans_600SemiBold" : "DMSans_400Regular",
                  fontSize: 14,
                  color: isActive ? "#FFFFFF" : isDone ? "#6B5A1E" : "#6D6B80",
                }}>
                  {task.label}
                </Text>

                {isActive && (
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "rgba(255,255,255,0.55)", textTransform: "uppercase", letterSpacing: 1 }}>
                    Active
                  </Text>
                )}
                {isDone && (
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "#C59B35", letterSpacing: 0.5 }}>
                    Done ✦
                  </Text>
                )}
              </View>
            );
          })}
        </View>

        {/* Today's Habits */}
        <View style={{
          marginHorizontal: 20, marginBottom: 16,
          backgroundColor: "#F5F0E8", borderRadius: 20, padding: 20,
          shadowColor: "#171534", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 18, color: "#171534" }}>Today's Habits</Text>
            {habitMeta.length > 0 && (
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: "#221B6B" }}>
                {habitMeta.filter((h) => habitHistory[days[6]]?.[h.id]).length} / {habitMeta.length}
              </Text>
            )}
          </View>
          {habitMeta.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 20 }}>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: "#6D6B80", marginBottom: 12 }}>No habits set up yet.</Text>
              <TouchableOpacity
                onPress={() => router.push("/(tabs)/habits" as any)}
                style={{ backgroundColor: "rgba(59,59,143,0.08)", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8 }}
              >
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: "#221B6B" }}>+ Add habits</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {habitMeta.map((habit) => {
                const today = days[6];
                const done = habitHistory[today]?.[habit.id] === true;
                return (
                  <View key={habit.id} style={{
                    flexDirection: "row", alignItems: "center", gap: 12,
                    paddingHorizontal: 12, paddingVertical: 12, borderRadius: 16, marginBottom: 8,
                    backgroundColor: done ? "rgba(59,59,143,0.05)" : "rgba(0,0,0,0.02)",
                    borderWidth: done ? 1 : 0,
                    borderColor: done ? "rgba(59,59,143,0.15)" : "transparent",
                  }}>
                    <View style={{
                      width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center",
                      backgroundColor: done ? "rgba(232,168,56,0.15)" : "#F8F6F3",
                    }}>
                      {done
                      ? <Feather name="check" size={16} color="#C59B35" />
                      : <Text style={{ fontSize: 18 }}>{habit.emoji}</Text>}
                    </View>
                    <Text style={{
                      fontFamily: "DMSans_500Medium", fontSize: 14, flex: 1,
                      color: done ? "#221B6B" : "#171534",
                    }}>
                      {habit.name}
                    </Text>
                    {done && <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: "#C59B35" }}>Done</Text>}
                  </View>
                );
              })}
              <TouchableOpacity onPress={() => router.push("/(tabs)/habits" as any)} style={{ alignItems: "center", paddingTop: 4 }}>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "#6D6B80" }}>Manage habits →</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* 7-Day Habit History */}
        {habitIds.length > 0 && (
          <View style={{
            marginHorizontal: 20, marginBottom: 16,
            backgroundColor: "#F5F0E8", borderRadius: 20, padding: 20,
            shadowColor: "#171534", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
          }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 18, color: "#171534" }}>Habit History</Text>
              <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "#6D6B80", letterSpacing: 1, textTransform: "uppercase" }}>7 days</Text>
            </View>

            {/* Day columns */}
            <View style={{ flexDirection: "row", gap: 6 }}>
              {days.map((d) => {
                const dow = new Date(d + "T12:00:00").getDay();
                const isToday = d === days[6];
                const completions = habitIds.map((id) => ({ id, done: habitHistory[d]?.[id] === true }));
                const rate = completions.length ? completions.filter((c) => c.done).length / completions.length : 0;
                return (
                  <View key={d} style={{ flex: 1, alignItems: "center", gap: 4 }}>
                    <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: isToday ? "#221B6B" : "#6D6B80" }}>
                      {DAY_ABBR[dow]}
                    </Text>
                    {completions.map((c) => (
                      <View key={c.id} style={{
                        width: "100%", height: 20, borderRadius: 6,
                        backgroundColor: c.done ? "rgba(59,59,143,0.65)" : "#EAE3DA",
                        alignItems: "center", justifyContent: "center",
                      }}>
                        {c.done && <Feather name="check" size={10} color="white" />}
                      </View>
                    ))}
                    <View style={{ width: "100%", height: 4, borderRadius: 2, backgroundColor: "#EAE3DA", overflow: "hidden" }}>
                      <View style={{ height: "100%", borderRadius: 2, backgroundColor: "rgba(59,59,143,0.5)", width: `${rate * 100}%` }} />
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Legend */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#EAE3DA" }}>
              {habitMeta.map((h) => (
                <View key={h.id} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Text style={{ fontSize: 12 }}>{h.emoji}</Text>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "#6D6B80" }}>{h.name}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
