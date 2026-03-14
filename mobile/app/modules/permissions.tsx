import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  isAccessibilityEnabled,
  canDrawOverlays,
  openAccessibilitySettings,
  openOverlaySettings,
  requestFamilyControlsAuth,
  getFamilyControlsStatus,
} from "@/lib/native-lock";

interface PermissionItem {
  id: string;
  title: string;
  desc: string;
  check: () => Promise<boolean>;
  open: () => Promise<void>;
}

const ANDROID_PERMISSIONS: PermissionItem[] = [
  {
    id: "accessibility",
    title: "Accessibility Service",
    desc: "Detects when a locked app is opened and shows the Monk Gate overlay.",
    check: isAccessibilityEnabled,
    open: openAccessibilitySettings,
  },
  {
    id: "overlay",
    title: "Draw Over Other Apps",
    desc: "Allows Zen Focus to show the full-screen Monk Gate when a locked app is detected.",
    check: canDrawOverlays,
    open: openOverlaySettings,
  },
];

export default function PermissionsScreen() {
  const router = useRouter();
  const [statuses, setStatuses] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const checkAll = async () => {
    setLoading(true);
    if (Platform.OS === "android") {
      const results: Record<string, boolean> = {};
      for (const p of ANDROID_PERMISSIONS) {
        results[p.id] = await p.check();
      }
      setStatuses(results);
    } else if (Platform.OS === "ios") {
      const status = await getFamilyControlsStatus();
      setStatuses({ familyControls: status === "approved" });
    }
    setLoading(false);
  };

  useEffect(() => {
    checkAll();
  }, []);

  const allGranted =
    Platform.OS === "android"
      ? ANDROID_PERMISSIONS.every((p) => statuses[p.id])
      : statuses.familyControls === true;

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-[#0F0F1A] items-center justify-center">
        <ActivityIndicator size="large" color="#5B5BD6" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="px-5 pt-6 pb-6">
          <Text className="text-4xl mb-4">🛡️</Text>
          <Text
            className="text-white text-2xl mb-2"
            style={{ fontFamily: "DMSerifDisplay_400Regular" }}
          >
            Enable App Blocking
          </Text>
          <Text
            className="text-[#6B6B8A] text-sm leading-6"
            style={{ fontFamily: "DMSans_400Regular" }}
          >
            To block locked apps system-wide, Zen Focus needs a few permissions.
            These are only used to show the Monk Gate when you try to open a
            locked app.
          </Text>
        </View>

        {/* Android permissions */}
        {Platform.OS === "android" && (
          <View className="px-5 gap-4 mb-6">
            {ANDROID_PERMISSIONS.map((p) => (
              <View
                key={p.id}
                className="rounded-3xl p-5 border"
                style={{
                  backgroundColor: "#1E1F35",
                  borderColor: statuses[p.id] ? "#4ADE80" : "#2A2B45",
                }}
              >
                <View className="flex-row items-center justify-between mb-2">
                  <Text
                    className="text-white text-sm font-semibold"
                    style={{ fontFamily: "DMSans_600SemiBold" }}
                  >
                    {p.title}
                  </Text>
                  <Text className={statuses[p.id] ? "text-green-400" : "text-[#6B6B8A]"}>
                    {statuses[p.id] ? "✓ Granted" : "Not granted"}
                  </Text>
                </View>
                <Text
                  className="text-[#6B6B8A] text-xs mb-3 leading-5"
                  style={{ fontFamily: "DMSans_400Regular" }}
                >
                  {p.desc}
                </Text>
                {!statuses[p.id] && (
                  <TouchableOpacity
                    onPress={async () => {
                      await p.open();
                      setTimeout(checkAll, 1500);
                    }}
                    className="self-start rounded-xl px-4 py-2 border border-[#2A2B45]"
                    style={{ backgroundColor: "#16172A" }}
                    activeOpacity={0.7}
                  >
                    <Text
                      className="text-white text-xs"
                      style={{ fontFamily: "DMSans_500Medium" }}
                    >
                      Open Settings →
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {/* iOS Family Controls */}
        {Platform.OS === "ios" && (
          <View className="px-5 mb-6">
            <View
              className="rounded-3xl p-5 border"
              style={{
                backgroundColor: "#1E1F35",
                borderColor: statuses.familyControls ? "#4ADE80" : "#2A2B45",
              }}
            >
              <View className="flex-row items-center justify-between mb-2">
                <Text
                  className="text-white text-sm font-semibold"
                  style={{ fontFamily: "DMSans_600SemiBold" }}
                >
                  Screen Time (Family Controls)
                </Text>
                <Text
                  className={
                    statuses.familyControls ? "text-green-400" : "text-[#6B6B8A]"
                  }
                >
                  {statuses.familyControls ? "✓ Approved" : "Not approved"}
                </Text>
              </View>
              <Text
                className="text-[#6B6B8A] text-xs mb-3 leading-5"
                style={{ fontFamily: "DMSans_400Regular" }}
              >
                Uses Apple's Screen Time API to show a shield when locked apps are
                opened. Your data stays private — no content is read.
              </Text>
              {!statuses.familyControls && (
                <TouchableOpacity
                  onPress={async () => {
                    await requestFamilyControlsAuth();
                    setTimeout(checkAll, 1000);
                  }}
                  className="self-start rounded-xl px-4 py-2"
                  style={{ backgroundColor: "#3B3B8F" }}
                  activeOpacity={0.7}
                >
                  <Text
                    className="text-white text-xs"
                    style={{ fontFamily: "DMSans_500Medium" }}
                  >
                    Grant Access →
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Continue */}
        <View className="px-5">
          <TouchableOpacity
            onPress={() => router.back()}
            className="rounded-2xl py-4 items-center"
            style={{ backgroundColor: allGranted ? "#3B3B8F" : "#2A2B45" }}
            activeOpacity={0.8}
          >
            <Text
              className="text-white font-semibold"
              style={{ fontFamily: "DMSans_600SemiBold" }}
            >
              {allGranted ? "All set — go back" : "Continue without full blocking"}
            </Text>
          </TouchableOpacity>
          {!allGranted && (
            <Text
              className="text-center text-[#6B6B8A] text-xs mt-3 leading-5"
              style={{ fontFamily: "DMSans_400Regular" }}
            >
              Without these permissions, Focus Lock still works — you'll receive
              notifications, but the Monk Gate overlay won't appear.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
