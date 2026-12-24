import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { localDateStr } from "@/lib/dates";
import { storage, STORAGE_KEYS } from "@/lib/storage";

const C = {
  bg: "#F8F6F3", card: "#F5F0E8", muted: "#EAE3DA",
  mutedFg: "#6D6B80", fg: "#171534", primary: "#221B6B",
  accent: "#C59B35", border: "#E3DAD0",
};

const DISTRACTIONS = [
  { id: "boredom", label: "Boredom",      emoji: "😔" },
  { id: "stress",  label: "Stress",       emoji: "⚡" },
  { id: "habit",   label: "Habit",        emoji: "🔄" },
  { id: "social",  label: "Social media", emoji: "📱" },
];

export default function ReflectionScreen() {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);

  // One answer per day; opening this again the same day shows it was saved
  useEffect(() => {
    storage.get<Record<string, string>>(STORAGE_KEYS.REFLECTIONS).then((all) => {
      setSelected(all?.[localDateStr()] ?? null);
    });
  }, []);

  const choose = async (id: string) => {
    setSelected(id);
    const all = (await storage.get<Record<string, string>>(STORAGE_KEYS.REFLECTIONS)) ?? {};
    await storage.set(STORAGE_KEYS.REFLECTIONS, { ...all, [localDateStr()]: id });
  };

  // Opened from a notification, there may be nothing to go back to
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

  if (selected) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
        <View style={{
          width: 64, height: 64, borderRadius: 32,
          backgroundColor: "rgba(197,155,53,0.2)", alignItems: "center", justifyContent: "center", marginBottom: 24,
        }}>
          <Text style={{ fontSize: 30 }}>🙏</Text>
        </View>
        <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 22, color: C.fg, marginBottom: 8 }}>
          Nice awareness.
        </Text>
        <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>
          We'll improve tomorrow.
        </Text>
        <TouchableOpacity onPress={() => setSelected(null)} style={{ marginTop: 32 }}>
          <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, textDecorationLine: "underline" }}>
            Reflect again
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={leave}
          style={{ marginTop: 16, paddingVertical: 12, paddingHorizontal: 32, borderRadius: 16, backgroundColor: C.primary }}
          activeOpacity={0.85}
        >
          <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 14, color: "#FFFFFF" }}>
            Return home
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 }}>
      {/* Icon */}
      <View style={{
        width: 56, height: 56, borderRadius: 28,
        backgroundColor: "rgba(34,27,107,0.1)", alignItems: "center", justifyContent: "center", marginBottom: 24,
      }}>
        <Text style={{ fontSize: 26 }}>🌙</Text>
      </View>

      <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 26, color: C.fg, marginBottom: 8 }}>
        Evening Reflection
      </Text>
      <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg, marginBottom: 32, textAlign: "center" }}>
        What distracted you most today?
      </Text>

      {/* 2×2 grid */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, width: "100%" }}>
        {DISTRACTIONS.map((d) => (
          <TouchableOpacity
            key={d.id}
            onPress={() => choose(d.id)}
            style={{
              width: "47%",
              alignItems: "center", paddingVertical: 20, paddingHorizontal: 12,
              borderRadius: 20,
              backgroundColor: C.card,
              borderWidth: 1, borderColor: C.border,
              shadowColor: C.primary, shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.06, shadowRadius: 8, elevation: 4,
            }}
            activeOpacity={0.85}
          >
            <View style={{
              width: 40, height: 40, borderRadius: 14,
              backgroundColor: C.muted, alignItems: "center", justifyContent: "center", marginBottom: 8,
            }}>
              <Text style={{ fontSize: 20 }}>{d.emoji}</Text>
            </View>
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.fg }}>{d.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}
