import React from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import { useDiscipline, DISCIPLINE_CONFIG, DisciplineMode } from "@/lib/discipline-context";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { mode, changesLeft, changeMode } = useDiscipline();

  const handleModeChange = (next: DisciplineMode) => {
    if (next === mode) return;
    const ok = changeMode(next);
    if (!ok) {
      Alert.alert(
        "Limit reached",
        "You can only change discipline mode twice per day.",
        [{ text: "OK" }]
      );
    }
  };

  const handleSignOut = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]);
  };

  const email = user?.email ?? "";
  const name = user?.user_metadata?.full_name ?? "Monk";

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="px-5 pt-6 pb-6">
          <Text
            className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-1"
            style={{ fontFamily: "DMSans_500Medium" }}
          >
            Your Profile
          </Text>
          <Text
            className="text-white text-3xl"
            style={{ fontFamily: "DMSerifDisplay_400Regular" }}
          >
            {name}
          </Text>
          <Text
            className="text-[#6B6B8A] text-sm mt-1"
            style={{ fontFamily: "DMSans_400Regular" }}
          >
            {email}
          </Text>
        </View>

        {/* Discipline mode */}
        <View className="mx-5 mb-5 bg-[#1E1F35] rounded-3xl p-5 border border-[#2A2B45]">
          <View className="flex-row items-center justify-between mb-1">
            <Text
              className="text-[#6B6B8A] text-xs uppercase tracking-widest"
              style={{ fontFamily: "DMSans_500Medium" }}
            >
              Discipline Mode
            </Text>
            <Text
              className="text-[#6B6B8A] text-xs"
              style={{ fontFamily: "DMSans_400Regular" }}
            >
              {changesLeft} change{changesLeft !== 1 ? "s" : ""} left today
            </Text>
          </View>

          <View className="gap-3 mt-3">
            {(["gentle", "balanced", "strict"] as DisciplineMode[]).map((m) => {
              const cfg = DISCIPLINE_CONFIG[m];
              const active = mode === m;
              const disabled = changesLeft === 0 && !active;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => handleModeChange(m)}
                  disabled={disabled}
                  className="rounded-2xl p-4 border"
                  style={{
                    borderColor: active ? cfg.color : "#2A2B45",
                    backgroundColor: active ? `${cfg.color}18` : "#16172A",
                    opacity: disabled ? 0.45 : 1,
                  }}
                  activeOpacity={0.7}
                >
                  <View className="flex-row items-center justify-between">
                    <Text
                      className="text-white text-sm font-semibold"
                      style={{ fontFamily: "DMSans_600SemiBold", color: active ? cfg.color : "white" }}
                    >
                      {cfg.label}
                    </Text>
                    {active && (
                      <View
                        className="rounded-full px-2 py-0.5"
                        style={{ backgroundColor: `${cfg.color}30` }}
                      >
                        <Text style={{ color: cfg.color, fontSize: 10, fontFamily: "DMSans_500Medium" }}>
                          Active
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    className="text-[#6B6B8A] text-xs mt-1"
                    style={{ fontFamily: "DMSans_400Regular" }}
                  >
                    {cfg.desc}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Account settings */}
        <View className="mx-5 mb-3">
          <TouchableOpacity
            onPress={() => router.push("/account")}
            className="rounded-2xl py-4 px-5 flex-row items-center justify-between border border-[#2A2B45]"
            style={{ backgroundColor: "#1E1F35" }}
            activeOpacity={0.7}
          >
            <Text className="text-white text-sm" style={{ fontFamily: "DMSans_500Medium" }}>Account Settings</Text>
            <Text className="text-[#6B6B8A]">›</Text>
          </TouchableOpacity>
        </View>

        {/* Sign out */}
        <View className="mx-5">
          <TouchableOpacity
            onPress={handleSignOut}
            className="rounded-2xl py-4 items-center border border-red-800/40"
            style={{ backgroundColor: "#1E1F35" }}
            activeOpacity={0.7}
          >
            <Text className="text-red-400 font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
              Sign Out
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
