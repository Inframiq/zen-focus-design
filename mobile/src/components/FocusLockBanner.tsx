import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { useFocusLock } from "@/hooks/use-focus-lock";
import { useCountdown } from "@/hooks/use-countdown";
import UnlockGate from "./UnlockGate";

const APP_ICONS: Record<string, string> = {
  instagram: "📷",
  youtube: "▶️",
  twitter: "𝕏",
  tiktok: "🎵",
  reddit: "👾",
  facebook: "📘",
  snapchat: "👻",
  linkedin: "💼",
};

export default function FocusLockBanner() {
  const { lock, validateUnlock, unlockEarly, fetchLock } = useFocusLock();
  const countdown = useCountdown(lock?.ends_at);
  const [showGate, setShowGate] = useState(false);
  const router = useRouter();

  if (!lock) return null;

  return (
    <>
      <TouchableOpacity
        onPress={() => router.push("/lock")}
        className="mx-5 mb-4 rounded-3xl overflow-hidden"
        style={{
          backgroundColor: "hsl(15, 70%, 18%)",
        }}
        activeOpacity={0.85}
      >
        <View className="p-4">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-white/50 text-[10px] uppercase tracking-widest">
              🔒 Focus Lock Active
            </Text>
            <Text className="text-white text-lg font-semibold">{countdown}</Text>
          </View>

          <View className="flex-row flex-wrap gap-2 mb-3">
            {lock.locked_apps.map((app) => (
              <View
                key={app}
                className="rounded-full px-3 py-1"
                style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
              >
                <Text className="text-white/80 text-xs">
                  {APP_ICONS[app] ?? "📱"} {app}
                </Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              setShowGate(true);
            }}
            className="self-start rounded-xl px-4 py-2"
            style={{ backgroundColor: "rgba(255,255,255,0.15)" }}
          >
            <Text className="text-white text-xs font-semibold">Unlock Early →</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      {showGate && (
        <UnlockGate
          lock={lock}
          onClose={() => setShowGate(false)}
          onUnlocked={() => {
            setShowGate(false);
            fetchLock();
          }}
          validateUnlock={validateUnlock}
          unlockEarly={unlockEarly}
        />
      )}
    </>
  );
}
