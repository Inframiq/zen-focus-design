import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { openTab } from "@/lib/tab-focus";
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
    openTab("focus");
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
        <View style={{ alignItems: "flex-end", marginBottom: 8, gap: 6 }}>
          {/* Lock Apps */}
          <TouchableOpacity
            onPress={() => { setOpen(false); router.push("/lock" as any); }}
            style={{
              flexDirection: "row", alignItems: "center", gap: 6,
              paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14,
              backgroundColor: "#3D1F15",
              shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.22, shadowRadius: 10, elevation: 8,
            }}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 12 }}>🔒</Text>
            <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 12, color: "#FFFFFF" }}>
              Lock Apps
            </Text>
          </TouchableOpacity>

          {/* Focus options */}
          {FOCUS_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.minutes}
              onPress={() => startSession(opt.minutes)}
              style={{
                paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14,
                backgroundColor: "#FFFFFF",
                shadowColor: "hsl(235,55%,28%)", shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.10, shadowRadius: 10, elevation: 6,
              }}
              activeOpacity={0.8}
            >
              <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 12, color: "#171534" }}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Main FAB */}
      <TouchableOpacity
        onPress={() => setOpen((o) => !o)}
        style={open ? {
          width: 44, height: 44, borderRadius: 22,
          backgroundColor: "#221B6B",
          alignItems: "center", justifyContent: "center",
          shadowColor: "hsl(235,55%,28%)", shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.30, shadowRadius: 14, elevation: 10,
        } : {
          flexDirection: "row", height: 40, borderRadius: 20,
          paddingHorizontal: 16, gap: 6,
          backgroundColor: "#221B6B",
          alignItems: "center", justifyContent: "center",
          shadowColor: "hsl(235,55%,28%)", shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.30, shadowRadius: 14, elevation: 10,
        }}
        activeOpacity={0.85}
      >
        {open
          ? <Feather name="x" size={18} color="#FFFFFF" />
          : <Text style={{ fontSize: 13 }}>⚡</Text>
        }
        {!open && (
          <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 12, color: "#FFFFFF" }}>
            Quick Focus
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}
