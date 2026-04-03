import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  AppState,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { getDistractionCount } from "@/lib/native-lock";

const C = {
  bg: "#F8F6F3",
  card: "#F5F0E8",
  muted: "#EAE3DA",
  mutedFg: "#6D6B80",
  fg: "#171534",
  primary: "#221B6B",
  accent: "#C59B35",
  border: "#E3DAD0",
};

const APPS = [
  { id: "instagram", label: "Instagram", icon: "📷" },
  { id: "youtube",   label: "YouTube",   icon: "▶️" },
  { id: "twitter",   label: "Twitter",   icon: "𝕏" },
  { id: "tiktok",    label: "TikTok",    icon: "🎵" },
  { id: "reddit",    label: "Reddit",    icon: "👾" },
  { id: "facebook",  label: "Facebook",  icon: "📘" },
];

const NUDGE_INTERVALS = [15, 20, 25, 30];

type Mode = "collapsed" | "expanded" | "active";

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function AppGuard() {
  const [mode, setMode] = useState<Mode>("collapsed");
  const [selectedApps, setSelectedApps] = useState<string[]>(["instagram", "youtube", "twitter", "tiktok"]);
  const [nudgeInterval, setNudgeInterval] = useState(20);
  const [elapsed, setElapsed] = useState(0);
  const [distractionCount, setDistractionCount] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const appStateRef = useRef(AppState.currentState);

  const loadDistractionCount = useCallback(async () => {
    const count = await getDistractionCount();
    setDistractionCount(count);
  }, []);

  useEffect(() => {
    if (mode === "active") {
      loadDistractionCount();
      intervalRef.current = setInterval(() => {
        setElapsed((e) => e + 1);
        loadDistractionCount();
      }, 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [mode]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && appStateRef.current !== "active" && mode === "active") {
        loadDistractionCount();
      }
      appStateRef.current = state;
    });
    return () => sub.remove();
  }, [mode]);

  const nudgesGiven = Math.floor(elapsed / (nudgeInterval * 60));
  const secondsUntilNextNudge = (nudgeInterval * 60) - (elapsed % (nudgeInterval * 60));
  const nextNudgeLabel = `Next nudge in ${Math.floor(secondsUntilNextNudge / 60)}m ${secondsUntilNextNudge % 60}s`;

  const toggleApp = (id: string) => {
    setSelectedApps((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  const handleStart = () => {
    setElapsed(0);
    setDistractionCount(0);
    setMode("active");
  };

  const handleStop = () => {
    setMode("collapsed");
    setElapsed(0);
  };

  // ── Collapsed ──────────────────────────────────────────────────────────────
  if (mode === "collapsed") {
    return (
      <TouchableOpacity
        onPress={() => setMode("expanded")}
        style={{
          marginHorizontal: 20,
          marginBottom: 20,
          borderRadius: 20,
          backgroundColor: C.card,
          borderWidth: 1.5,
          borderColor: C.border,
          paddingHorizontal: 16,
          paddingVertical: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          shadowColor: C.primary,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.42,
          shadowRadius: 7,
          elevation: 20,
        }}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={["hsl(235,55%,24%)", "hsl(248,48%,38%)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="shield" size={16} color="white" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: C.fg }}>
            Screen Guard
          </Text>
          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, marginTop: 1 }}>
            {selectedApps.length === 0
              ? "Select apps to guard"
              : selectedApps.length === 1
              ? `Guarding ${selectedApps[0]}`
              : selectedApps.length === 2
              ? `Guarding ${selectedApps[0]} & ${selectedApps[1]}`
              : `Guarding ${selectedApps[0]} & ${selectedApps.length - 1} more`}
          </Text>
        </View>
        <Feather name="chevron-down" size={16} color={C.mutedFg} />
      </TouchableOpacity>
    );
  }

  // ── Active ─────────────────────────────────────────────────────────────────
  if (mode === "active") {
    return (
      <View
        style={{
          marginHorizontal: 20,
          marginBottom: 20,
          borderRadius: 24,
          overflow: "hidden",
          shadowColor: C.primary,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.55,
          shadowRadius: 7,
          elevation: 22,
        }}
      >
        <LinearGradient
          colors={["hsl(235,55%,22%)", "hsl(248,48%,32%)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 20 }}
        >
          {/* Warm glow */}
          <View
            style={{
              position: "absolute",
              top: -30,
              right: -30,
              width: 130,
              height: 130,
              borderRadius: 65,
              backgroundColor: "rgba(197,155,53,0.14)",
            }}
          />

          {/* Header label */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 }}>
            <Feather name="shield" size={12} color="rgba(255,255,255,0.45)" />
            <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "rgba(255,255,255,0.45)", letterSpacing: 2, textTransform: "uppercase" }}>
              Screen Guard · Active
            </Text>
          </View>

          {/* Elapsed + Stop row */}
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 28, color: "#FFFFFF", lineHeight: 32 }}>
                {formatElapsed(elapsed)}
              </Text>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>
                combined on {selectedApps.slice(0, 2).join(" & ")}{selectedApps.length > 2 ? ` & ${selectedApps.length - 2} more` : ""}
              </Text>

              {/* Nudge dots */}
              <View style={{ flexDirection: "row", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
                {Array.from({ length: Math.max(nudgesGiven + 2, 5) }).map((_, i) => (
                  <View
                    key={i}
                    style={{
                      width: 8, height: 8, borderRadius: 4,
                      backgroundColor: i < nudgesGiven
                        ? "rgba(255,255,255,0.85)"
                        : i === nudgesGiven
                        ? "rgba(255,255,255,0.35)"
                        : "rgba(255,255,255,0.12)",
                    }}
                  />
                ))}
              </View>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 10, color: "rgba(255,255,255,0.35)", marginTop: 6 }}>
                {nudgesGiven > 0 ? `${nudgesGiven} nudge${nudgesGiven > 1 ? "s" : ""} sent · ` : ""}
                Next in {nextNudgeLabel}
              </Text>
            </View>

            {/* Stop button — small, right-aligned (matches web) */}
            <TouchableOpacity
              onPress={handleStop}
              style={{
                flexShrink: 0,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 10,
                backgroundColor: "rgba(255,255,255,0.1)",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.14)",
              }}
              activeOpacity={0.8}
            >
              <Feather name="square" size={12} color="rgba(255,255,255,0.65)" />
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: "rgba(255,255,255,0.65)" }}>
                Stop
              </Text>
            </TouchableOpacity>
          </View>

          {/* App chips */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)" }}>
            {selectedApps.map((id) => {
              const app = APPS.find((a) => a.id === id);
              return (
                <View
                  key={id}
                  style={{
                    flexDirection: "row", alignItems: "center", gap: 4,
                    borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3,
                    backgroundColor: "rgba(255,255,255,0.12)",
                  }}
                >
                  <Text style={{ fontSize: 10 }}>{app?.icon}</Text>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "rgba(255,255,255,0.6)" }}>
                    {app?.label}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Intervals display */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
            <Feather name="clock" size={12} color="rgba(255,255,255,0.3)" />
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 10, color: "rgba(255,255,255,0.3)" }}>
              Intervals: {nudgeInterval}m → {nudgeInterval * 2}m → every 2m
            </Text>
          </View>
        </LinearGradient>
      </View>
    );
  }

  // ── Expanded ───────────────────────────────────────────────────────────────
  return (
    <View
      style={{
        marginHorizontal: 20,
        marginBottom: 20,
        borderRadius: 24,
        backgroundColor: C.card,
        borderWidth: 1.5,
        borderColor: C.border,
        padding: 20,
        shadowColor: C.primary,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.45,
        shadowRadius: 10,
        elevation: 28,
      }}
    >
      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <LinearGradient
            colors={["hsl(235,55%,24%)", "hsl(248,48%,38%)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="shield" size={14} color="white" />
          </LinearGradient>
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: C.fg }}>
            Screen Guard
          </Text>
        </View>
        <TouchableOpacity onPress={() => setMode("collapsed")} style={{ padding: 4 }}>
          <Feather name="chevron-up" size={18} color={C.mutedFg} />
        </TouchableOpacity>
      </View>

      {/* Discipline mode badge */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          backgroundColor: "rgba(34,27,107,0.06)",
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 8,
          marginBottom: 16,
          borderWidth: 1,
          borderColor: "rgba(34,27,107,0.1)",
        }}
      >
        <Feather name="zap" size={12} color={C.primary} />
        <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: C.primary }}>
          Discipline Mode — nudges & awareness
        </Text>
      </View>

      {/* Notice */}
      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, lineHeight: 18, marginBottom: 16 }}>
        You'll receive gentle nudges via notification when you open these apps.
      </Text>

      {/* App selection */}
      <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, letterSpacing: 2, textTransform: "uppercase", marginBottom: 10 }}>
        Monitor apps
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
        {APPS.map((app) => {
          const selected = selectedApps.includes(app.id);
          return (
            <TouchableOpacity
              key={app.id}
              onPress={() => toggleApp(app.id)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                borderRadius: 20,
                paddingHorizontal: 12,
                paddingVertical: 7,
                backgroundColor: selected
                  ? C.primary
                  : C.muted,
                shadowColor: selected ? C.primary : "transparent",
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: selected ? 0.3 : 0,
                shadowRadius: 8,
                elevation: selected ? 3 : 0,
              }}
              activeOpacity={0.75}
            >
              {selected && <Feather name="check" size={12} color="#F5F0E8" />}
              <Text style={{ fontSize: 12 }}>{app.icon}</Text>
              <Text style={{
                fontFamily: "DMSans_500Medium",
                fontSize: 12,
                color: selected ? "#F5F0E8" : C.mutedFg,
              }}>
                {app.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Nudge interval */}
      <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, letterSpacing: 2, textTransform: "uppercase", marginBottom: 10 }}>
        First nudge after
      </Text>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 20 }}>
        {NUDGE_INTERVALS.map((mins) => {
          const active = nudgeInterval === mins;
          return (
            <TouchableOpacity
              key={mins}
              onPress={() => setNudgeInterval(mins)}
              style={{
                flex: 1,
                borderRadius: 14,
                paddingVertical: 10,
                alignItems: "center",
                backgroundColor: active ? C.primary : C.muted,
                borderWidth: 1.5,
                borderColor: active ? C.primary : C.border,
              }}
              activeOpacity={0.75}
            >
              <Text style={{
                fontFamily: "DMSans_600SemiBold",
                fontSize: 13,
                color: active ? "#F5F0E8" : C.mutedFg,
              }}>
                {mins}m
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Escalation preview */}
      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: C.mutedFg, marginBottom: 16 }}>
        Nudges every {nudgeInterval} min → {nudgeInterval * 2} min → then every hour
      </Text>

      {/* Start button */}
      <TouchableOpacity
        onPress={handleStart}
        disabled={selectedApps.length === 0}
        style={{
          borderRadius: 18,
          paddingVertical: 16,
          alignItems: "center",
          backgroundColor: selectedApps.length > 0 ? C.primary : C.muted,
          shadowColor: selectedApps.length > 0 ? C.primary : "transparent",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 12,
          elevation: selectedApps.length > 0 ? 6 : 0,
        }}
        activeOpacity={0.85}
      >
        <Text style={{
          fontFamily: "DMSans_600SemiBold",
          fontSize: 15,
          color: selectedApps.length > 0 ? "#F5F0E8" : C.mutedFg,
        }}>
          {selectedApps.length === 0
            ? "Select at least one app"
            : selectedApps.length === 1
            ? `Start guarding ${selectedApps[0]}`
            : selectedApps.length === 2
            ? `Start guarding ${selectedApps[0]} & ${selectedApps[1]}`
            : `Start guarding ${selectedApps[0]} & ${selectedApps.length - 1} more`}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
