import React, { useEffect, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";

interface Stats {
  total_focus_minutes: number;
  streak_days: number;
  sessions_completed: number;
  locks_set: number;
}

export default function ProgressScreen() {
  const { session } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.access_token) return;
    apiFetch("/progress/stats", session.access_token)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setStats(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [session]);

  const METRICS = stats
    ? [
        { label: "Focus Time", value: `${Math.floor((stats.total_focus_minutes ?? 0) / 60)}h ${(stats.total_focus_minutes ?? 0) % 60}m`, emoji: "⏱️" },
        { label: "Day Streak", value: `${stats.streak_days ?? 0}`, emoji: "🔥" },
        { label: "Sessions", value: `${stats.sessions_completed ?? 0}`, emoji: "🧘" },
        { label: "Locks Set", value: `${stats.locks_set ?? 0}`, emoji: "🔒" },
      ]
    : [];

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
          <View className="mx-5 bg-[#1E1F35] rounded-3xl p-6 border border-[#2A2B45] items-center">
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
      </ScrollView>
    </SafeAreaView>
  );
}
