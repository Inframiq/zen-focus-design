import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useFocusLock } from "@/hooks/use-focus-lock";
import { useCountdown } from "@/hooks/use-countdown";
import UnlockGate from "@/components/UnlockGate";

const APPS = [
  { id: "instagram", label: "Instagram", icon: "📷" },
  { id: "youtube", label: "YouTube", icon: "▶️" },
  { id: "twitter", label: "Twitter / X", icon: "𝕏" },
  { id: "tiktok", label: "TikTok", icon: "🎵" },
  { id: "reddit", label: "Reddit", icon: "👾" },
  { id: "facebook", label: "Facebook", icon: "📘" },
  { id: "snapchat", label: "Snapchat", icon: "👻" },
  { id: "linkedin", label: "LinkedIn", icon: "💼" },
];

const DURATIONS = [
  { minutes: 30, label: "30 min" },
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
  { minutes: 480, label: "8 hours" },
];

const APP_ICONS: Record<string, string> = Object.fromEntries(
  APPS.map((a) => [a.id, a.icon])
);
const APP_NAMES: Record<string, string> = Object.fromEntries(
  APPS.map((a) => [a.id, a.label])
);

export default function FocusLockScreen() {
  const router = useRouter();
  const { lock, createLock, validateUnlock, unlockEarly, fetchLock } = useFocusLock();
  const countdown = useCountdown(lock?.ends_at);

  const [selectedApps, setSelectedApps] = useState<string[]>(["instagram", "youtube"]);
  const [selectedDuration, setSelectedDuration] = useState(60);
  const [locking, setLocking] = useState(false);
  const [showUnlockGate, setShowUnlockGate] = useState(false);

  const toggleApp = (id: string) =>
    setSelectedApps((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );

  const handleLock = async () => {
    if (selectedApps.length === 0 || locking) return;
    setLocking(true);
    await createLock(selectedApps, selectedDuration);
    setLocking(false);
  };

  const activeDurationLabel =
    DURATIONS.find((d) => d.minutes === selectedDuration)?.label ?? "";

  // ── Active lock view ─────────────────────────────────────────────────────────
  if (lock) {
    return (
      <>
        <SafeAreaView className="flex-1 bg-[#0F0F1A]">
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View className="flex-row items-center gap-3 px-5 pt-4 pb-6">
              <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2">
                <Text className="text-[#6B6B8A] text-lg">←</Text>
              </TouchableOpacity>
              <View className="flex-1">
                <Text
                  className="text-[#6B6B8A] text-[10px] uppercase tracking-widest"
                  style={{ fontFamily: "DMSans_500Medium" }}
                >
                  Monk Mode
                </Text>
                <Text
                  className="text-white text-2xl"
                  style={{ fontFamily: "DMSerifDisplay_400Regular" }}
                >
                  Focus Lock
                </Text>
              </View>
              <Text className="text-lg">🛡️</Text>
            </View>

            {/* Active lock card */}
            <View
              className="mx-5 rounded-3xl overflow-hidden mb-5"
              style={{
                backgroundColor: "hsl(15, 70%, 18%)",
              }}
            >
              <View className="p-6">
                <View className="flex-row items-center gap-2 mb-4">
                  <Text className="text-white/45 text-[10px] uppercase tracking-widest" style={{ fontFamily: "DMSans_500Medium" }}>
                    🛡️ Lock Active
                  </Text>
                </View>

                <Text
                  className="text-white"
                  style={{ fontSize: 44, fontFamily: "DMSerifDisplay_400Regular" }}
                >
                  {countdown}
                </Text>
                <Text className="text-white/45 text-xs mb-5" style={{ fontFamily: "DMSans_400Regular" }}>
                  remaining
                </Text>

                {/* Locked apps */}
                <View className="flex-row flex-wrap gap-2 mb-4">
                  {lock.locked_apps.map((app) => (
                    <View
                      key={app}
                      className="rounded-full px-3 py-1 flex-row items-center gap-1.5"
                      style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                    >
                      <Text style={{ fontSize: 12 }}>{APP_ICONS[app] ?? "📱"}</Text>
                      <Text
                        className="text-white/80 text-xs"
                        style={{ fontFamily: "DMSans_500Medium" }}
                      >
                        {APP_NAMES[app] ?? app}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Info row */}
                <View
                  className="flex-row justify-between pt-4"
                  style={{ borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)" }}
                >
                  <Text className="text-white/35 text-[11px]" style={{ fontFamily: "DMSans_400Regular" }}>
                    Locked for {lock.duration_minutes} min total
                  </Text>
                  <Text className="text-white/35 text-[11px]" style={{ fontFamily: "DMSans_400Regular" }}>
                    Auto-unlocks when time ends
                  </Text>
                </View>
              </View>
            </View>

            {/* Unlock early section */}
            <View className="mx-5">
              <View
                className="rounded-3xl p-5 mb-4 border border-[#2A2B45]"
                style={{ backgroundColor: "#1E1F35" }}
              >
                <Text
                  className="text-white text-base mb-1"
                  style={{ fontFamily: "DMSerifDisplay_400Regular" }}
                >
                  Need to unlock early?
                </Text>
                <Text
                  className="text-[#6B6B8A] text-xs mb-4 leading-6"
                  style={{ fontFamily: "DMSans_400Regular" }}
                >
                  The monk will ask why. Share an honest reason — if it's genuine, the lock opens.
                </Text>
                <TouchableOpacity
                  onPress={() => setShowUnlockGate(true)}
                  className="rounded-2xl py-4 items-center flex-row justify-center gap-2"
                  style={{ backgroundColor: "#3B3B8F" }}
                  activeOpacity={0.8}
                >
                  <Text className="text-white text-sm font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                    🔓 Reflect & Unlock Early
                  </Text>
                </TouchableOpacity>
              </View>

              <Text
                className="text-center text-[11px] text-[#6B6B8A] leading-6"
                style={{ fontFamily: "DMSans_400Regular" }}
              >
                You set this lock with intention.{"\n"}The discomfort is temporary — the growth is not.
              </Text>
            </View>
          </ScrollView>
        </SafeAreaView>

        {showUnlockGate && (
          <UnlockGate
            lock={lock}
            onClose={() => setShowUnlockGate(false)}
            onUnlocked={() => {
              setShowUnlockGate(false);
              fetchLock();
            }}
            validateUnlock={validateUnlock}
            unlockEarly={unlockEarly}
          />
        )}
      </>
    );
  }

  // ── Setup view ───────────────────────────────────────────────────────────────
  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="flex-row items-center gap-3 px-5 pt-4 pb-6">
          <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2">
            <Text className="text-[#6B6B8A] text-lg">←</Text>
          </TouchableOpacity>
          <View className="flex-1">
            <Text
              className="text-[#6B6B8A] text-[10px] uppercase tracking-widest"
              style={{ fontFamily: "DMSans_500Medium" }}
            >
              Monk Mode
            </Text>
            <Text
              className="text-white text-2xl"
              style={{ fontFamily: "DMSerifDisplay_400Regular" }}
            >
              Focus Lock
            </Text>
          </View>
          <Text className="text-lg">🛡️</Text>
        </View>

        {/* App selector */}
        <View className="px-5 mb-6">
          <Text
            className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-3"
            style={{ fontFamily: "DMSans_500Medium" }}
          >
            Apps to lock
          </Text>
          <View className="flex-row flex-wrap gap-2.5">
            {APPS.map((app) => {
              const selected = selectedApps.includes(app.id);
              return (
                <TouchableOpacity
                  key={app.id}
                  onPress={() => toggleApp(app.id)}
                  className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5 border"
                  style={{
                    width: "47%",
                    backgroundColor: selected ? "#3B3B8F" : "#1E1F35",
                    borderColor: selected ? "#5B5BD6" : "#2A2B45",
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontSize: 18 }}>{app.icon}</Text>
                  <Text
                    style={{
                      fontSize: 13,
                      fontFamily: "DMSans_500Medium",
                      color: selected ? "white" : "#E8E6F0",
                    }}
                  >
                    {app.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Duration selector */}
        <View className="px-5 mb-8">
          <Text
            className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-3"
            style={{ fontFamily: "DMSans_500Medium" }}
          >
            Duration
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {DURATIONS.map((d) => {
              const active = selectedDuration === d.minutes;
              return (
                <TouchableOpacity
                  key={d.minutes}
                  onPress={() => setSelectedDuration(d.minutes)}
                  className="rounded-2xl px-4 py-2.5 border"
                  style={{
                    backgroundColor: active ? "#3B3B8F" : "#1E1F35",
                    borderColor: active ? "#5B5BD6" : "#2A2B45",
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontFamily: "DMSans_500Medium",
                      color: active ? "white" : "#6B6B8A",
                    }}
                  >
                    {d.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* CTA */}
        <View className="px-5">
          <TouchableOpacity
            onPress={handleLock}
            disabled={selectedApps.length === 0 || locking}
            className="rounded-2xl py-4 items-center flex-row justify-center gap-2"
            style={{
              backgroundColor:
                selectedApps.length === 0 || locking ? "#2A2B45" : "#3B3B8F",
            }}
            activeOpacity={0.8}
          >
            {locking ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text
                className="text-white font-semibold"
                style={{ fontFamily: "DMSans_600SemiBold" }}
              >
                🔒 Lock for {activeDurationLabel}
              </Text>
            )}
          </TouchableOpacity>

          <Text
            className="text-center text-xs mt-4 leading-6"
            style={{ color: "#6B6B8A", fontFamily: "DMSans_400Regular" }}
          >
            Apps unlock automatically when the timer ends.{"\n"}
            Unlocking early requires a reflection with the monk.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
