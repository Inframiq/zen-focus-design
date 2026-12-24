import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { appName } from "@/lib/app-names";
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
        style={{
          marginHorizontal: 20,
          marginBottom: 16,
          borderRadius: 24,
          backgroundColor: "#4E1F0E", // Android needs a solid background to draw the card and its shadow
          shadowColor: "#2D0E00",
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.3,
          shadowRadius: 16,
          elevation: 10,
        }}
        activeOpacity={0.88}
      >
        <LinearGradient
          colors={["hsl(15,70%,18%)", "hsl(25,62%,28%)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 20, borderRadius: 24, overflow: "hidden" }}
        >
          {/* Warm glow */}
          <View
            style={{
              position: "absolute",
              top: -30,
              right: -30,
              width: 120,
              height: 120,
              borderRadius: 60,
              backgroundColor: "rgba(197,155,53,0.15)",
            }}
          />

          {/* Header row */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                fontFamily: "DMSans_500Medium",
                fontSize: 10,
                color: "rgba(255,255,255,0.5)",
                letterSpacing: 2,
                textTransform: "uppercase",
              }}
            >
              🔒 Focus Lock Active
            </Text>
            <Text
              style={{
                fontFamily: "DMSerifDisplay_400Regular",
                fontSize: 20,
                color: "#FFFFFF",
              }}
            >
              {countdown}
            </Text>
          </View>

          {/* Locked app chips */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {lock.locked_apps.map((app) => (
              <View
                key={app}
                style={{
                  borderRadius: 20,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  backgroundColor: "rgba(255,255,255,0.12)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.15)",
                }}
              >
                <Text
                  style={{
                    fontFamily: "DMSans_400Regular",
                    fontSize: 12,
                    color: "rgba(255,255,255,0.8)",
                  }}
                >
                  {APP_ICONS[app] ?? "📱"} {appName(app)}
                </Text>
              </View>
            ))}
          </View>

          {/* Unlock button */}
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              setShowGate(true);
            }}
            style={{
              alignSelf: "flex-start",
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 8,
              backgroundColor: "rgba(255,255,255,0.16)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.22)",
            }}
          >
            <Text
              style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 12,
                color: "#FFFFFF",
              }}
            >
              Unlock Early →
            </Text>
          </TouchableOpacity>
        </LinearGradient>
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
