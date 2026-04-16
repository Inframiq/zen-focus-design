import React, { useState, useEffect, useRef } from "react";
import { View, Text, ScrollView, TouchableOpacity, Vibration } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTabFocus } from "@/lib/tab-focus";
import Svg, { Circle } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { consumeFocusAutostart } from "@/lib/focus-signal";
import { storage, STORAGE_KEYS } from "@/lib/storage";

const DURATIONS = [
  { label: "5 min",  seconds: 300 },
  { label: "10 min", seconds: 600 },
  { label: "15 min", seconds: 900 },
  { label: "25 min", seconds: 1500 },
  { label: "30 min", seconds: 1800 },
  { label: "45 min", seconds: 2700 },
  { label: "1 hour", seconds: 3600 },
];

// Ladder task durations in order (must match use-home-stats DEFAULT)
const LADDER_DURATIONS = [30, 60, 120, 180, 300];

async function accumulateFocusMinutes(minutes: number) {
  const today = new Date().toISOString().slice(0, 10);
  const saved = await storage.get<{ date: string; minutes: number }>(STORAGE_KEYS.FOCUS_MINUTES_TODAY);
  const current = saved?.date === today ? saved.minutes : 0;
  await storage.set(STORAGE_KEYS.FOCUS_MINUTES_TODAY, { date: today, minutes: current + minutes });
}

async function advanceLadderIfMatch(completedSeconds: number) {
  const today = new Date().toISOString().slice(0, 10);
  const saved = await storage.get<{ date: string; count: number }>(STORAGE_KEYS.LADDER_PROGRESS);
  const count = saved?.date === today ? saved.count : 0;
  if (count >= LADDER_DURATIONS.length) return; // already complete
  if (LADDER_DURATIONS[count] === completedSeconds) {
    await storage.set(STORAGE_KEYS.LADDER_PROGRESS, { date: today, count: count + 1 });
  }
}

type SessionState = "idle" | "active" | "paused" | "done";

const RING_R = 120;
const RING_SIZE = 280;
const CIRCUMFERENCE = 2 * Math.PI * RING_R;

export default function FocusScreen() {
  const { session } = useAuth();
  const [selectedDuration, setSelectedDuration] = useState(1500);
  const [sessionTitle, setSessionTitle] = useState<string | null>(null);
  const [state, setState] = useState<SessionState>("idle");
  const [remaining, setRemaining] = useState(1500);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number>(0);
  const savedRef = useRef(false);

  useEffect(() => {
    if (state === "active") {
      intervalRef.current = setInterval(() => {
        setRemaining((r) => {
          if (r <= 1) {
            clearInterval(intervalRef.current!);
            setState("done");
            Vibration.vibrate([0, 500, 200, 500]);
            if (session?.access_token && !savedRef.current) {
              savedRef.current = true;
              const actualMins = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 60000));
              accumulateFocusMinutes(actualMins).catch(() => {});
              apiFetch("/focus/sessions", session.access_token, {
                method: "POST",
                body: JSON.stringify({ duration_minutes: actualMins }),
              }).catch(() => {});
              advanceLadderIfMatch(selectedDuration).catch(() => {});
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

  const { isFocused } = useTabFocus(1);
  useEffect(() => {
    if (!isFocused) return;
    consumeFocusAutostart().then((signal) => {
      if (signal) {
        savedRef.current = false;
        startedAtRef.current = Date.now();
        setSelectedDuration(signal.duration);
        setRemaining(signal.duration);
        setSessionTitle(signal.title);
        setState("active");
      } else {
        setSessionTitle(null);
      }
    });
  }, [isFocused]);

  const start = () => {
    savedRef.current = false;
    startedAtRef.current = Date.now();
    setSessionTitle(null); // manual start — no mission title
    setRemaining(selectedDuration);
    setState("active");
  };

  const extendFive = () => {
    setRemaining((r) => r + 300);
    setSelectedDuration((d) => d + 300);
  };

  const pause  = () => setState("paused");
  const resume = () => setState("active");
  const reset  = () => { setState("idle"); setSessionTitle(null); setRemaining(selectedDuration); };

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const timeDisplay = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  const progress = state === "idle" ? 0 : 1 - remaining / selectedDuration;
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  const ringColor = state === "done" ? "#22C55E" : state === "active" || state === "paused" ? "#221B6B" : "#EAEAF2";
  const statusLabel = state === "active" ? "Stay present" : state === "paused" ? "Paused" : state === "done" ? "Complete" : "Ready to begin";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8F6F3" }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 28, paddingBottom: 8 }}>
          <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 11, color: "#6D6B80", letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>
            Monk Mode
          </Text>
          <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 32, color: "#171534" }}>
            Focus Session
          </Text>
        </View>

        {/* Session title (active/paused) */}
        {state !== "idle" && (
          <Text style={{
            fontFamily: "DMSans_500Medium", fontSize: 12, color: "#6D6B80",
            letterSpacing: 1.5, textTransform: "uppercase",
            textAlign: "center", marginBottom: 4, marginTop: 4,
          }}>
            {sessionTitle
              ? sessionTitle
              : `${DURATIONS.find((d) => d.seconds === selectedDuration)?.label ?? ""} session`}
          </Text>
        )}

        {/* SVG Ring Timer */}
        <View style={{ alignItems: "center", paddingVertical: 24 }}>
          <View style={{ width: RING_SIZE, height: RING_SIZE, alignItems: "center", justifyContent: "center" }}>
            <Svg width={RING_SIZE} height={RING_SIZE} style={{ position: "absolute" }}>
              {/* Background ring */}
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_R}
                fill="none"
                stroke="#EAEAF2"
                strokeWidth={3}
              />
              {/* Progress ring */}
              {state !== "idle" && (
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_R}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={strokeDashoffset}
                  rotation={-90}
                  origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
                />
              )}
            </Svg>

            {/* Time display */}
            <View style={{ alignItems: "center" }}>
              <Text style={{
                fontFamily: "DMSerifDisplay_400Regular",
                fontSize: 56,
                color: "#171534",
                letterSpacing: -1,
              }}>
                {timeDisplay}
              </Text>
              <Text style={{
                fontFamily: "DMSans_400Regular",
                fontSize: 13,
                color: "#6D6B80",
                marginTop: 6,
              }}>
                {statusLabel}
              </Text>
            </View>
          </View>
        </View>

        {/* Controls */}
        <View style={{ paddingHorizontal: 20, gap: 12 }}>

          {/* IDLE: duration picker + start */}
          {state === "idle" && (
            <View style={{
              backgroundColor: "#F5F0E8", borderRadius: 24, padding: 20,
              shadowColor: "#171534", shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
            }}>
              <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "#6D6B80", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 12 }}>
                Duration
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
                {DURATIONS.map((d) => {
                  const active = selectedDuration === d.seconds;
                  return (
                    <TouchableOpacity
                      key={d.seconds}
                      onPress={() => { setSelectedDuration(d.seconds); setRemaining(d.seconds); }}
                      style={{
                        borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10,
                        backgroundColor: active ? "#221B6B" : "#F8F6F3",
                        borderWidth: 1.5,
                        borderColor: active ? "#221B6B" : "#E3DAD0",
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={{
                        fontFamily: "DMSans_500Medium", fontSize: 13,
                        color: active ? "#F5F0E8" : "#6D6B80",
                      }}>
                        {d.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={start}
                style={{
                  backgroundColor: "#221B6B", borderRadius: 18, paddingVertical: 18,
                  flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12,
                  shadowColor: "#221B6B", shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.4, shadowRadius: 16, elevation: 10,
                }}
                activeOpacity={0.85}
              >
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}>
                  <Feather name="play" size={13} color="white" />
                </View>
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 16, color: "#F5F0E8" }}>
                  Begin Session
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ACTIVE */}
          {state === "active" && (
            <View style={{ flexDirection: "row", gap: 10, justifyContent: "center", marginTop: 8 }}>
              <TouchableOpacity
                onPress={pause}
                style={{
                  backgroundColor: "#F5F0E8", borderRadius: 56, width: 56, height: 56,
                  alignItems: "center", justifyContent: "center",
                  shadowColor: "#171534", shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.07, shadowRadius: 12, elevation: 4,
                  borderWidth: 1.5, borderColor: "#E3DAD0",
                }}
                activeOpacity={0.8}
              >
                <Feather name="pause" size={20} color="#171534" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={extendFive}
                style={{
                  backgroundColor: "#F5F0E8", borderRadius: 56, height: 56,
                  paddingHorizontal: 20,
                  alignItems: "center", justifyContent: "center",
                  borderWidth: 1.5, borderColor: "#E3DAD0",
                  flexDirection: "row", gap: 6,
                }}
                activeOpacity={0.7}
              >
                <Feather name="plus" size={16} color="#6D6B80" />
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 14, color: "#6D6B80" }}>5m</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* PAUSED */}
          {state === "paused" && (
            <View style={{ flexDirection: "row", gap: 10, justifyContent: "center", marginTop: 8 }}>
              <TouchableOpacity
                onPress={resume}
                style={{
                  backgroundColor: "#221B6B", borderRadius: 56, width: 56, height: 56,
                  alignItems: "center", justifyContent: "center",
                  shadowColor: "#221B6B", shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.36, shadowRadius: 16, elevation: 10,
                }}
                activeOpacity={0.85}
              >
                <Feather name="play" size={20} color="#F5F0E8" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={reset}
                style={{
                  backgroundColor: "#F5F0E8", borderRadius: 56, width: 56, height: 56,
                  alignItems: "center", justifyContent: "center",
                  borderWidth: 1.5, borderColor: "#E3DAD0",
                }}
                activeOpacity={0.8}
              >
                <Feather name="square" size={18} color="#6D6B80" />
              </TouchableOpacity>
            </View>
          )}

          {/* DONE */}
          {state === "done" && (
            <View style={{ gap: 10 }}>
              <View style={{
                backgroundColor: "#F5F0E8", borderRadius: 24, padding: 24, alignItems: "center",
                shadowColor: "#22C55E", shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
              }}>
                <Text style={{ fontSize: 32, marginBottom: 8 }}>✦</Text>
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 22, color: "#171534", marginBottom: 6 }}>
                  Session Complete
                </Text>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: "#6D6B80", textAlign: "center" }}>
                  Well done. Your focus grows stronger.
                </Text>
              </View>
              <TouchableOpacity
                onPress={reset}
                style={{
                  backgroundColor: "#221B6B", borderRadius: 18, paddingVertical: 18, alignItems: "center",
                  shadowColor: "#221B6B", shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.36, shadowRadius: 16, elevation: 10,
                }}
                activeOpacity={0.85}
              >
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: "#F5F0E8" }}>Start Again</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
