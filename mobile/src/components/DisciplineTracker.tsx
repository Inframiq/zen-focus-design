import React, { useState, useEffect, useCallback } from "react";
import { View, Text, AppState } from "react-native";
import Svg, { Path, Circle } from "react-native-svg";
import { getDistractionCount } from "@/lib/native-lock";
import { loadHabits } from "@/lib/habits-storage";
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

export default function DisciplineTracker({ stats }: Props) {
  const { focusSessionsToday, dailyFocusGoal } = stats;
  const [habitsDone, setHabitsDone] = useState(stats.habitsDoneToday);
  const [totalHabits, setTotalHabits] = useState(stats.totalHabits);
  const [distractions, setDistractions] = useState(0);

  const refresh = useCallback(() => {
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
      label: "Focus Sessions",
      value: focusSessionsToday,
      total: dailyFocusGoal,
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
      backgroundColor: "#F5F0E8", borderRadius: 24, padding: 20,
      // shadow-card equivalent
      shadowColor: "#221B6B",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.45,
      shadowRadius: 10,
      elevation: 28,
    }}>
      <Text style={{
        fontFamily: "DMSans_500Medium", fontSize: 10, color: "#6D6B80",
        letterSpacing: 2, textTransform: "uppercase", marginBottom: 20,
      }}>
        Daily Discipline
      </Text>

      <View style={{ gap: 16 }}>
        {items.map((item) => {
          const isComplete = item.total != null && item.total > 0 && item.value >= item.total;
          const pct = item.total ? Math.min(1, item.value / item.total) : null;

          // Pick emboss style: accent (done), muted (distraction), primary (default)
          const embossVariant = isComplete ? emboss.accent : item.isDistraction ? emboss.muted : emboss.primary;
          const iconColor = isComplete ? "#C59B35" : item.isDistraction ? "#6D6B80" : "#221B6B";

          return (
            <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              {/* Embossed icon container — rounded square like web */}
              <View style={{ ...emboss.base, ...embossVariant }}>
                <item.Icon color={iconColor} />
              </View>

              {/* Content */}
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 13, color: "#171534" }}>
                    {item.label}
                  </Text>
                  <Text style={{
                    fontFamily: "DMSans_600SemiBold", fontSize: 13,
                    color: isComplete ? "#C59B35" : item.isDistraction ? "#6D6B80" : "#171534",
                  }}>
                    {item.total != null ? `${item.value} / ${item.total}` : `${item.value} ${item.unit ?? ""}`}
                  </Text>
                </View>
                {pct !== null && (
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: "#EAE3DA", overflow: "hidden" }}>
                    <View style={{
                      height: "100%", borderRadius: 3,
                      width: `${pct * 100}%`,
                      backgroundColor: isComplete ? "#C59B35" : "rgba(34,27,107,0.55)",
                    }} />
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
