import React, { useState } from "react";
import { View, Text, TouchableOpacity, Animated } from "react-native";
import { useRouter } from "expo-router";
import { triggerFocusAutostart } from "@/lib/focus-signal";

const FOCUS_OPTIONS = [
  { minutes: 10, label: "10 min" },
  { minutes: 25, label: "25 min" },
  { minutes: 45, label: "45 min" },
];

export default function QuickFocusFAB() {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const startSession = async (minutes: number) => {
    setOpen(false);
    await triggerFocusAutostart({ duration: minutes * 60, title: `${minutes} min focus` });
    router.navigate("/(tabs)/focus" as any);
  };

  return (
    <View style={{
      position: "absolute",
      bottom: 24,
      right: 20,
      alignItems: "flex-end",
      zIndex: 50,
    }} pointerEvents="box-none">
      {/* Expanded options */}
      {open && (
        <View style={{ alignItems: "flex-end", marginBottom: 10, gap: 8 }}>
          {/* Lock Apps */}
          <TouchableOpacity
            onPress={() => { setOpen(false); router.push("/lock" as any); }}
            style={{
              flexDirection: "row", alignItems: "center", gap: 8,
              paddingHorizontal: 18, paddingVertical: 12, borderRadius: 18,
              backgroundColor: "#3D1F15",
              shadowColor: "#000", shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.28, shadowRadius: 16, elevation: 10,
            }}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 13 }}>🔒</Text>
            <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: "#FFFFFF" }}>
              Lock Apps
            </Text>
          </TouchableOpacity>

          {/* Focus options */}
          {FOCUS_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.minutes}
              onPress={() => startSession(opt.minutes)}
              style={{
                paddingHorizontal: 18, paddingVertical: 12, borderRadius: 18,
                backgroundColor: "#FFFFFF",
                shadowColor: "hsl(235,55%,28%)", shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.12, shadowRadius: 16, elevation: 8,
              }}
              activeOpacity={0.8}
            >
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: "#171534" }}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Main FAB */}
      <TouchableOpacity
        onPress={() => setOpen((o) => !o)}
        style={{
          width: 56, height: 56, borderRadius: 28,
          backgroundColor: "#221B6B",
          alignItems: "center", justifyContent: "center",
          shadowColor: "hsl(235,55%,28%)", shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.36, shadowRadius: 20, elevation: 14,
        }}
        activeOpacity={0.85}
      >
        <Text style={{ fontSize: 22 }}>{open ? "✕" : "⚡"}</Text>
      </TouchableOpacity>
      <Text style={{
        fontFamily: "DMSans_600SemiBold", fontSize: 10, color: "#6D6B80",
        letterSpacing: 0.5, textAlign: "center", marginTop: 4,
      }}>
        Quick Focus
      </Text>
    </View>
  );
}
