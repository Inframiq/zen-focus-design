import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { loadHabitHistory, loadHabits } from "@/lib/habits-storage";

interface Stats {
  total_focus_minutes: number;
  streak_days: number;
  sessions_completed: number;
  locks_set: number;
}

function last7Days(): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split("T")[0]);
  }
  return days;
}

const DAY_ABBR = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export default function ProgressScreen() {
  const { session } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [habitHistory, setHabitHistory] = useState<Record<string, Record<string, boolean>>>({});
  const [habitNames, setHabitNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!session?.access_token) return;
    apiFetch("/progress/stats", session.access_token)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setStats(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [session]);

  useEffect(() => {
    loadHabitHistory().then(setHabitHistory);
    loadHabits().then((state) => {
      const map: Record<string, string> = {};
      state.habits.forEach((h) => { map[h.id] = `${h.emoji} ${h.name}`; });
      setHabitNames(map);
    });
  }, []);

  const METRICS = stats
    ? [
        { label: "Focus Time", value: `${Math.floor((stats.total_focus_minutes ?? 0) / 60)}h ${(stats.total_focus_minutes ?? 0) % 60}m`, emoji: "⏱️" },
        { label: "Day Streak", value: `${stats.streak_days ?? 0}`, emoji: "🔥" },
        { label: "Sessions", value: `${stats.sessions_completed ?? 0}`, emoji: "🧘" },
        { label: "Locks Set", value: `${stats.locks_set ?? 0}`, emoji: "🔒" },
      ]
    : [];

  const days = last7Days();

  // Collect all habit IDs seen across 7 days
  const habitIds = Array.from(
    new Set(days.flatMap((d) => Object.keys(habitHistory[d] ?? {})))
  );

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="px-5 pt-6 pb-4">
          <Text
            className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-1"
            style={{ fontFamily: "DMSans_500Medium" }}
          >
            Your Journey
          </Text>
          <Text
            className="text-white text-3xl"
            style={{ fontFamily: "DMSerifDisplay_400Regular" }}
          >
            Progress
          </Text>
        </View>

        {loading ? (
          <View className="items-center py-16">
            <ActivityIndicator size="large" color="#5B5BD6" />
          </View>
        ) : stats ? (
          <>
            <View className="px-5 flex-row flex-wrap gap-3 mb-6">
              {METRICS.map((m) => (
                <View
                  key={m.label}
                  className="rounded-3xl p-5 border border-[#2A2B45]"
                  style={{ width: "47%", backgroundColor: "#1E1F35" }}
                >
                  <Text className="text-2xl mb-2">{m.emoji}</Text>
                  <Text
                    className="text-white text-2xl font-bold"
                    style={{ fontFamily: "DMSerifDisplay_400Regular" }}
                  >
                    {m.value}
                  </Text>
                  <Text
                    className="text-[#6B6B8A] text-xs mt-1"
                    style={{ fontFamily: "DMSans_400Regular" }}
                  >
                    {m.label}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View className="mx-5 mb-6 bg-[#1E1F35] rounded-3xl p-6 border border-[#2A2B45] items-center">
            <Text className="text-4xl mb-3">🌱</Text>
            <Text
              className="text-white text-lg mb-2"
              style={{ fontFamily: "DMSerifDisplay_400Regular" }}
            >
              Your journey begins here
            </Text>
            <Text
              className="text-[#6B6B8A] text-sm text-center leading-6"
              style={{ fontFamily: "DMSans_400Regular" }}
            >
              Start a focus session or set a lock to begin tracking your progress.
            </Text>
          </View>
        )}

        {/* 7-day habit history */}
        {habitIds.length > 0 && (
          <View className="mx-5 bg-[#1E1F35] rounded-3xl p-5 border border-[#2A2B45]">
            <Text
              className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-4"
              style={{ fontFamily: "DMSans_500Medium" }}
            >
              7-Day Habit History
            </Text>

            {/* Day headers */}
            <View className="flex-row mb-3">
              <View style={{ width: 120 }} />
              {days.map((d) => {
                const dow = new Date(d + "T12:00:00").getDay();
                const isToday = d === new Date().toISOString().split("T")[0];
                return (
                  <View key={d} className="flex-1 items-center">
                    <Text
                      style={{
                        fontSize: 10,
                        fontFamily: "DMSans_500Medium",
                        color: isToday ? "#5B5BD6" : "#6B6B8A",
                      }}
                    >
                      {DAY_ABBR[dow]}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* Habit rows */}
            {habitIds.map((hid) => (
              <View key={hid} className="flex-row items-center mb-3">
                <View style={{ width: 120 }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 11,
                      fontFamily: "DMSans_400Regular",
                      color: "#B8B8D0",
                    }}
                  >
                    {habitNames[hid] ?? hid}
                  </Text>
                </View>
                {days.map((d) => {
                  const done = habitHistory[d]?.[hid] === true;
                  const tracked = habitHistory[d] && hid in habitHistory[d];
                  return (
                    <View key={d} className="flex-1 items-center">
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 6,
                          backgroundColor: done ? "#5B5BD6" : tracked ? "#2A2B45" : "#1A1B2E",
                          borderWidth: 1,
                          borderColor: done ? "#5B5BD6" : "#2A2B45",
                        }}
                      />
                    </View>
                  );
                })}
              </View>
            ))}

            {/* Legend */}
            <View className="flex-row gap-4 mt-2">
              <View className="flex-row items-center gap-1">
                <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: "#5B5BD6" }} />
                <Text style={{ fontSize: 10, color: "#6B6B8A", fontFamily: "DMSans_400Regular" }}>Done</Text>
              </View>
              <View className="flex-row items-center gap-1">
                <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: "#2A2B45", borderWidth: 1, borderColor: "#2A2B45" }} />
                <Text style={{ fontSize: 10, color: "#6B6B8A", fontFamily: "DMSans_400Regular" }}>Missed</Text>
              </View>
            </View>
          </View>
        )}

        {habitIds.length === 0 && !loading && (
          <View className="mx-5 mt-2 bg-[#1E1F35] rounded-3xl p-5 border border-[#2A2B45] items-center">
            <Text className="text-2xl mb-2">✅</Text>
            <Text className="text-[#6B6B8A] text-sm text-center" style={{ fontFamily: "DMSans_400Regular" }}>
              Add habits to see your 7-day completion history here.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
