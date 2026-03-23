import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Vibration,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";

const DURATIONS = [
  { label: "5 min", seconds: 300 },
  { label: "10 min", seconds: 600 },
  { label: "15 min", seconds: 900 },
  { label: "25 min", seconds: 1500 },
  { label: "30 min", seconds: 1800 },
  { label: "45 min", seconds: 2700 },
  { label: "1 hour", seconds: 3600 },
];

type SessionState = "idle" | "active" | "paused" | "done";

export default function FocusScreen() {
  const { session } = useAuth();
  const [selectedDuration, setSelectedDuration] = useState(1500);
  const [state, setState] = useState<SessionState>("idle");
  const [remaining, setRemaining] = useState(1500);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    if (state === "active") {
      intervalRef.current = setInterval(() => {
        setRemaining((r) => {
          if (r <= 1) {
            clearInterval(intervalRef.current!);
            setState("done");
            Vibration.vibrate([0, 500, 200, 500]);
            // Report session to backend
            if (session?.access_token) {
              const actualMins = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 60000));
              apiFetch("/focus/sessions", session.access_token, {
                method: "POST",
                body: JSON.stringify({ duration_minutes: actualMins }),
              }).catch(() => {});
            }
            return 0;
          }
          return r - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [state]);

  const start = () => {
    startedAtRef.current = Date.now();
    setRemaining(selectedDuration);
    setState("active");
  };

  const extendFive = () => {
    setRemaining((r) => r + 300);
    setSelectedDuration((d) => d + 300);
  };

  const pause = () => setState("paused");
  const resume = () => setState("active");
  const reset = () => {
    setState("idle");
    setRemaining(selectedDuration);
  };

  const h = Math.floor(remaining / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  const s = remaining % 60;
  const timeDisplay = h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

  const progress = state === "idle" ? 0 : 1 - remaining / selectedDuration;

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
            Monk Mode
          </Text>
          <Text
            className="text-white text-3xl"
            style={{ fontFamily: "DMSerifDisplay_400Regular" }}
          >
            Focus Session
          </Text>
        </View>

        {/* Timer display */}
        <View className="items-center py-12">
          <View
            className="rounded-full items-center justify-center"
            style={{
              width: 220,
              height: 220,
              backgroundColor: "#1E1F35",
              borderWidth: 4,
              borderColor: state === "active" ? "#5B5BD6" : state === "done" ? "#4ADE80" : "#2A2B45",
            }}
          >
            <Text
              style={{
                fontSize: 52,
                color: "white",
                fontFamily: "DMSerifDisplay_400Regular",
              }}
            >
              {timeDisplay}
            </Text>
            {state !== "idle" && (
              <Text
                className="text-[#6B6B8A] text-xs mt-1 uppercase tracking-widest"
                style={{ fontFamily: "DMSans_500Medium" }}
              >
                {state === "active" ? "focusing" : state === "paused" ? "paused" : "complete!"}
              </Text>
            )}
          </View>
        </View>

        {/* Duration picker (only when idle) */}
        {state === "idle" && (
          <View className="px-5 mb-8">
            <Text
              className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-3"
              style={{ fontFamily: "DMSans_500Medium" }}
            >
              Duration
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {DURATIONS.map((d) => {
                const active = selectedDuration === d.seconds;
                return (
                  <TouchableOpacity
                    key={d.seconds}
                    onPress={() => { setSelectedDuration(d.seconds); setRemaining(d.seconds); }}
                    className="rounded-2xl px-4 py-2.5 border"
                    style={{
                      backgroundColor: active ? "#3B3B8F" : "#1E1F35",
                      borderColor: active ? "#5B5BD6" : "#2A2B45",
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={{
                        color: active ? "white" : "#6B6B8A",
                        fontSize: 13,
                        fontFamily: "DMSans_500Medium",
                      }}
                    >
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Controls */}
        <View className="px-5 gap-3">
          {state === "idle" && (
            <TouchableOpacity
              onPress={start}
              className="rounded-2xl py-4 items-center"
              style={{ backgroundColor: "#3B3B8F" }}
              activeOpacity={0.8}
            >
              <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                Begin Session
              </Text>
            </TouchableOpacity>
          )}

          {state === "active" && (
            <View className="gap-3">
              <TouchableOpacity
                onPress={pause}
                className="rounded-2xl py-4 items-center border border-[#2A2B45]"
                style={{ backgroundColor: "#1E1F35" }}
                activeOpacity={0.8}
              >
                <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                  Pause
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={extendFive}
                className="rounded-2xl py-3 items-center border border-[#2A2B45]"
                style={{ backgroundColor: "#16172A" }}
                activeOpacity={0.7}
              >
                <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_500Medium" }}>
                  + 5 min
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {state === "paused" && (
            <>
              <TouchableOpacity
                onPress={resume}
                className="rounded-2xl py-4 items-center"
                style={{ backgroundColor: "#3B3B8F" }}
                activeOpacity={0.8}
              >
                <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                  Resume
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={reset}
                className="rounded-2xl py-4 items-center border border-[#2A2B45]"
                style={{ backgroundColor: "#1E1F35" }}
                activeOpacity={0.8}
              >
                <Text className="text-[#6B6B8A] font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                  Reset
                </Text>
              </TouchableOpacity>
            </>
          )}

          {state === "done" && (
            <>
              <View className="bg-green-900/30 rounded-2xl p-4 items-center border border-green-700/30 mb-2">
                <Text className="text-green-400 text-2xl mb-1">✦</Text>
                <Text className="text-white font-semibold mb-1" style={{ fontFamily: "DMSans_600SemiBold" }}>
                  Session Complete
                </Text>
                <Text className="text-[#6B6B8A] text-xs text-center" style={{ fontFamily: "DMSans_400Regular" }}>
                  Well done. You showed up for yourself.
                </Text>
              </View>
              <TouchableOpacity
                onPress={reset}
                className="rounded-2xl py-4 items-center"
                style={{ backgroundColor: "#3B3B8F" }}
                activeOpacity={0.8}
              >
                <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                  New Session
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
