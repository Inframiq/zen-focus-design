import React, { useEffect, useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, AppState } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import { useFocusLock } from "@/hooks/use-focus-lock";
import FocusLockBanner from "@/components/FocusLockBanner";
import { getDistractionCount } from "@/lib/native-lock";

const QUICK_ACTIONS = [
  { label: "Focus Session", emoji: "🧘", route: "/focus" },
  { label: "AI Coach", emoji: "🤖", route: "/coach" },
  { label: "Lock Apps", emoji: "🔒", route: "/lock" },
  { label: "Reflect", emoji: "📖", route: "/reflection" },
];

export default function HomeScreen() {
  const { user } = useAuth();
  const { lock } = useFocusLock();
  const router = useRouter();
  const [distractionCount, setDistractionCount] = useState(0);

  const refreshDistractions = useCallback(async () => {
    const count = await getDistractionCount();
    setDistractionCount(count);
  }, []);

  // Refresh count on mount and every time the app comes to foreground
  useEffect(() => {
    refreshDistractions();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshDistractions();
    });
    return () => sub.remove();
  }, [refreshDistractions]);

  const firstName = user?.user_metadata?.full_name?.split(" ")[0] ?? "Friend";
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="px-5 pt-6 pb-4">
          <Text
            className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-1"
            style={{ fontFamily: "DMSans_500Medium" }}
          >
            {greeting}
          </Text>
          <Text
            className="text-white text-3xl"
            style={{ fontFamily: "DMSerifDisplay_400Regular" }}
          >
            {firstName}
          </Text>
        </View>

        {/* Focus lock banner (if active) */}
        {lock && <FocusLockBanner />}

        {/* Quick actions */}
        <View className="px-5 mb-6">
          <Text
            className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-3"
            style={{ fontFamily: "DMSans_500Medium" }}
          >
            Quick Actions
          </Text>
          <View className="flex-row flex-wrap gap-3">
            {QUICK_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.route}
                onPress={() => router.push(action.route as any)}
                className="bg-[#1E1F35] rounded-2xl p-4 border border-[#2A2B45]"
                style={{ width: "47%" }}
                activeOpacity={0.7}
              >
                <Text className="text-2xl mb-2">{action.emoji}</Text>
                <Text
                  className="text-white text-sm"
                  style={{ fontFamily: "DMSans_500Medium" }}
                >
                  {action.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Distraction count */}
        <View className="mx-5 mb-5 rounded-3xl p-5 flex-row items-center justify-between"
          style={{ backgroundColor: "#1E1F35", borderWidth: 1, borderColor: "#2A2B45" }}>
          <View className="flex-row items-center gap-3">
            <View className="w-10 h-10 rounded-2xl items-center justify-center"
              style={{ backgroundColor: "#2A2B45" }}>
              <Text className="text-base">⚡</Text>
            </View>
            <Text className="text-white text-sm" style={{ fontFamily: "DMSans_500Medium" }}>
              Distractions
            </Text>
          </View>
          <Text
            className="text-sm font-semibold"
            style={{
              fontFamily: "DMSans_500Medium",
              color: distractionCount === 0 ? "#6B6B8A" : "#E8A838",
            }}
          >
            {distractionCount} today
          </Text>
        </View>

        {/* Daily intention card */}
        <View className="mx-5 rounded-3xl p-5 mb-5" style={{ backgroundColor: "#1E1F35", borderWidth: 1, borderColor: "#2A2B45" }}>
          <Text
            className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2"
            style={{ fontFamily: "DMSans_500Medium" }}
          >
            Today's Intention
          </Text>
          <Text
            className="text-white text-base leading-7"
            style={{ fontFamily: "DMSerifDisplay_400Regular" }}
          >
            "The present moment is the only moment available to us, and it is the door to all moments."
          </Text>
          <Text
            className="text-[#6B6B8A] text-xs mt-3"
            style={{ fontFamily: "DMSans_400Regular" }}
          >
            — Thich Nhat Hanh
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
