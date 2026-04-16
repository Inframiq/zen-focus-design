import React, { useState, useEffect, useCallback } from "react";
import { View, Text, AppState } from "react-native";
import Svg, { Path, Circle } from "react-native-svg";
import { getDistractionCount } from "@/lib/native-lock";
import { loadHabits } from "@/lib/habits-storage";
import { storage, STORAGE_KEYS } from "@/lib/storage";
import type { HomeStats } from "@/hooks/use-home-stats";

interface Props {
  stats: HomeStats;
}

// ── Emboss icon container styles (match web icon-emboss-* CSS) ────────────────
const emboss = {
  base: {
    width: 40, height: 40, borderRadius: 14, // rounded-2xl like web
    alignItems: "center" as const, justifyContent: "center" as const,
    borderWidth: 1,
  },
  muted: {
    backgroundColor: "#F5F2EC",
    borderColor: "rgba(255,255,255,0.88)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  primary: {
    backgroundColor: "rgba(34,27,107,0.15)",
    borderColor: "rgba(255,255,255,0.55)",
    shadowColor: "#221B6B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 2,
  },
  accent: {
    backgroundColor: "rgba(197,155,53,0.22)",
    borderColor: "rgba(255,255,255,0.50)",
    shadowColor: "#C59B35",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 2,
  },
};

// ── Lucide-matching SVG icons at 18×18 (same as web) ─────────────────────────
function BrainIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z"
        stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"
      />
      <Path
        d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z"
        stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckCircleIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="m9 12 2 2 4-4" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ZapIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"
        stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"
      />
    </Svg>
  );
}

function readHabitStats(cb: (done: number, total: number) => void) {
  loadHabits().then((state) => {
    const today = new Date().toISOString().split("T")[0];
    if (state.lastResetDate !== today) {
      cb(0, state.habits.length);
      return;
    }
    const done = state.habits.filter((h) => h.status === "done").length;
    cb(done, state.habits.length);
  });
}

function formatMins(m: number) {
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

export default function DisciplineTracker({ stats }: Props) {
  const goalMinutes = stats.dailyFocusGoalHours * 60;
  const [focusMinutes, setFocusMinutes] = useState(stats.focusMinutesToday);
  const [habitsDone, setHabitsDone] = useState(stats.habitsDoneToday);
  const [totalHabits, setTotalHabits] = useState(stats.totalHabits);
  const [distractions, setDistractions] = useState(0);

  // Keep local focus minutes in sync when backend stats arrive
  useEffect(() => {
    if (stats.focusMinutesToday > focusMinutes) setFocusMinutes(stats.focusMinutesToday);
  }, [stats.focusMinutesToday]);

  const refresh = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    storage.get<{ date: string; minutes: number }>(STORAGE_KEYS.FOCUS_MINUTES_TODAY).then((saved) => {
      const local = saved?.date === today ? saved.minutes : 0;
      setFocusMinutes((prev) => Math.max(prev, local));
    });
    readHabitStats((done, total) => {
      setHabitsDone(done);
      setTotalHabits(total);
    });
    getDistractionCount().then(setDistractions);
  }, []);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const items = [
    {
      Icon: BrainIcon,
      label: "Focus Time",
      value: focusMinutes,
      total: goalMinutes,
      displayValue: formatMins(focusMinutes),
      displayTotal: formatMins(goalMinutes),
      isDistraction: false,
    },
    {
      Icon: CheckCircleIcon,
      label: "Habits Done",
      value: totalHabits > 0 ? habitsDone : stats.habitsDoneToday,
      total: totalHabits > 0 ? totalHabits : stats.totalHabits,
      isDistraction: false,
    },
    {
      Icon: ZapIcon,
      label: "Distractions",
      value: distractions,
      total: null,
      unit: "today",
      isDistraction: true,
    },
  ];

  return (
    <View style={{
      marginHorizontal: 20, marginBottom: 20,
      backgroundColor: "#FFFFFF",
      borderRadius: 24,
      borderWidth: 1,
      borderColor: "#EDE8E0",
      shadowColor: "#221B6B",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.10,
      shadowRadius: 20,
      elevation: 10,
      overflow: "hidden",
    }}>
      {/* Header */}
      <View style={{
        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
        paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16,
        borderBottomWidth: 1, borderBottomColor: "#F0EBE3",
      }}>
        <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 20, color: "#171534" }}>
          Daily Discipline
        </Text>
        <View style={{
          backgroundColor: "#F5F0E8", borderRadius: 10,
          paddingHorizontal: 10, paddingVertical: 4,
        }}>
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 9, color: "#6D6B80", letterSpacing: 1, textTransform: "uppercase" }}>
            Today
          </Text>
        </View>
      </View>

      {/* Metric rows */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
        {items.map((item, index) => {
          const isComplete = item.total != null && item.total > 0 && item.value >= item.total;
          const pct = item.total ? Math.min(1, item.value / item.total) : null;

          const iconBg    = isComplete ? "rgba(197,155,53,0.12)" : "rgba(34,27,107,0.07)";
          const iconColor = isComplete ? "#C59B35" : "#221B6B";
          const barColor  = isComplete ? "#C59B35" : "#221B6B";
          const valueColor = isComplete ? "#C59B35" : "#171534";

          return (
            <View
              key={item.label}
              style={{
                paddingVertical: 16,
                borderBottomWidth: index < items.length - 1 ? 1 : 0,
                borderBottomColor: "#F5F0EA",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                {/* Icon */}
                <View style={{
                  width: 40, height: 40, borderRadius: 13,
                  backgroundColor: iconBg,
                  alignItems: "center", justifyContent: "center",
                }}>
                  <item.Icon color={iconColor} />
                </View>

                {/* Label + big value */}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "#6D6B80", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 3 }}>
                    {item.label}
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
                    <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 20, color: valueColor }}>
                      {(item as any).displayValue ?? item.value}
                    </Text>
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: "#9D9BAE" }}>
                      {item.total != null
                        ? `/ ${(item as any).displayTotal ?? item.total}`
                        : (item.unit ?? "")}
                    </Text>
                  </View>
                </View>

                {/* Completion badge */}
                {isComplete && (
                  <View style={{
                    backgroundColor: "rgba(197,155,53,0.10)",
                    borderWidth: 1, borderColor: "rgba(197,155,53,0.28)",
                    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5,
                  }}>
                    <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 10, color: "#C59B35" }}>
                      Done ✦
                    </Text>
                  </View>
                )}
              </View>

              {/* Progress bar — aligned under label */}
              {pct !== null && (
                <View style={{
                  marginTop: 10, marginLeft: 54,
                  height: 4, borderRadius: 4,
                  backgroundColor: "#F0EBE3",
                  overflow: "hidden",
                }}>
                  <View style={{
                    height: "100%", borderRadius: 4,
                    width: `${Math.max(pct * 100, pct > 0 ? 4 : 0)}%`,
                    backgroundColor: barColor,
                    opacity: isComplete ? 1 : 0.7,
                  }} />
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
