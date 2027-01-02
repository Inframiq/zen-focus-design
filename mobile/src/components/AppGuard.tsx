import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import AppIcon from "@/components/AppIcon";
import { useSocialApps } from "@/hooks/use-social-apps";
import { APP_IDS, appName, pickedApps } from "@/lib/app-names";
import { logger } from "@/lib/logger";
import { type Guard, guardProgress, loadGuard, startGuard, stopGuard } from "@/lib/screen-guard";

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

const USUAL_APPS = ["instagram", "youtube", "twitter", "tiktok"];

const NUDGE_INTERVALS = [15, 20, 25, 30];

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function AppGuard() {
  const router = useRouter();
  const [guard, setGuard] = useState<Guard | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const installed = useSocialApps();
  const offered = installed?.map((app) => app.id) ?? [];
  const [picked, setPicked] = useState<string[] | null>(null);
  const selectedApps = pickedApps(offered, picked, USUAL_APPS);
  const [nudgeInterval, setNudgeInterval] = useState(20);
  const mode = guard ? "active" : expanded ? "expanded" : "collapsed";

  // Pick a running guard back up after the app was closed
  useEffect(() => {
    loadGuard().then(setGuard);
  }, []);

  useEffect(() => {
    if (!guard) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [guard]);

  const { elapsedSec, nudges, nextNudgeSec } = guard
    ? guardProgress(guard, now)
    : { elapsedSec: 0, nudges: 0, nextNudgeSec: 0 };

  const toggleApp = (id: string) => {
    setPicked(selectedApps.includes(id) ? selectedApps.filter((a) => a !== id) : [...selectedApps, id]);
  };

  const names = (ids: string[]) => ids.map(appName);
  const summary = (labels: string[]) =>
    labels.length <= 2 ? labels.join(" & ") : `${labels[0]} & ${labels.length - 1} more`;

  const handleStart = async () => {
    try {
      const { granted } = await Notifications.requestPermissionsAsync();
      if (!granted) throw new Error("notifications are turned off");
      setGuard(await startGuard(names(selectedApps), nudgeInterval));
      setExpanded(false);
    } catch (err) {
      logger.error("AppGuard", "could not start", err);
      Alert.alert("Screen Guard couldn't start", "Check that notifications are allowed for Zen Monk.");
    }
  };

  // Screen Guard only reminds; Focus Lock is what blocks. Opens it with the same apps picked.
  const openFocusLock = (ids: string[]) =>
    router.push({ pathname: "/lock", params: { apps: ids.join(",") } });

  const handleStop = async () => {
    setGuard(null);
    await stopGuard();
  };

  // ── Collapsed ──────────────────────────────────────────────────────────────
  if (mode === "collapsed") {
    return (
      <TouchableOpacity
        onPress={() => setExpanded(true)}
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
          <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 14, color: C.fg }}>
            Screen Guard
          </Text>
          <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, marginTop: 1 }}>
            {!installed
              ? " "
              : selectedApps.length === 0
              ? "Select apps to guard"
              : `Reminders for ${summary(names(selectedApps))}`}
          </Text>
        </View>
        <Feather name="chevron-down" size={16} color={C.mutedFg} />
      </TouchableOpacity>
    );
  }

  // ── Active ─────────────────────────────────────────────────────────────────
  if (guard) {
    return (
      // The shadow and the clipping need separate views: on Android one view doing both,
      // with no background of its own, showed only its shadow
      <View
        key="active"
        style={{
          marginHorizontal: 20,
          marginBottom: 20,
          borderRadius: 24,
          backgroundColor: C.primary,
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
          style={{ padding: 20, borderRadius: 24, overflow: "hidden" }}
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
            <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "rgba(255,255,255,0.45)" }}>
              Screen Guard · active
            </Text>
          </View>

          {/* Elapsed + Stop row */}
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 28, letterSpacing: -0.7, color: "#FFFFFF", lineHeight: 32 }}>
                {formatElapsed(elapsedSec)}
              </Text>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>
                since you started guarding {summary(guard.apps)}
              </Text>

              {/* Nudge dots */}
              <View style={{ flexDirection: "row", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
                {Array.from({ length: Math.min(Math.max(nudges + 2, 5), 12) }).map((_, i) => (
                  <View
                    key={i}
                    style={{
                      width: 8, height: 8, borderRadius: 4,
                      backgroundColor: i < nudges
                        ? "rgba(255,255,255,0.85)"
                        : i === nudges
                        ? "rgba(255,255,255,0.35)"
                        : "rgba(255,255,255,0.12)",
                    }}
                  />
                ))}
              </View>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "rgba(255,255,255,0.35)", marginTop: 6 }}>
                {nudges > 0 ? `${nudges} nudge${nudges > 1 ? "s" : ""} sent · ` : ""}
                Next nudge in {formatElapsed(nextNudgeSec)}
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
              <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 12, color: "rgba(255,255,255,0.65)" }}>
                Stop
              </Text>
            </TouchableOpacity>
          </View>

          {/* App chips */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.08)" }}>
            {guard.apps.map((label) => {
              const id = APP_IDS.find((a) => appName(a) === label);
              return (
                <View
                  key={label}
                  style={{
                    flexDirection: "row", alignItems: "center", gap: 4,
                    borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3,
                    backgroundColor: "rgba(255,255,255,0.12)",
                  }}
                >
                  {id && <AppIcon id={id} size={16} />}
                  <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "rgba(255,255,255,0.6)" }}>
                    {label}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Intervals display */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
            <Feather name="clock" size={12} color="rgba(255,255,255,0.3)" />
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "rgba(255,255,255,0.3)" }}>
              A nudge every {guard.intervalMin} minutes until you stop
            </Text>
          </View>

          <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 16, marginBottom: 8 }}>
            Reminders only, doesn't block apps
          </Text>
          <TouchableOpacity
            onPress={() => openFocusLock(APP_IDS.filter((id) => guard.apps.includes(appName(id))))}
            style={{
              flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
              borderRadius: 14, paddingVertical: 12,
              backgroundColor: "rgba(255,255,255,0.14)",
              borderWidth: 1, borderColor: "rgba(255,255,255,0.22)",
            }}
            activeOpacity={0.8}
          >
            <Feather name="lock" size={13} color="#FFFFFF" />
            <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 13, color: "#FFFFFF" }}>
              Block these apps instead
            </Text>
          </TouchableOpacity>
        </LinearGradient>
      </View>
    );
  }

  // ── Expanded ───────────────────────────────────────────────────────────────
  return (
    <View
      key="expanded"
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
          <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: C.fg }}>
            Screen Guard
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setExpanded(false)}
          accessibilityRole="button"
          accessibilityLabel="Close Screen Guard"
          style={{ padding: 4 }}
        >
          <Feather name="chevron-up" size={18} color={C.mutedFg} />
        </TouchableOpacity>
      </View>

      {/* Badge */}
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
        <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.primary }}>
          Reminders only, doesn't block apps
        </Text>
      </View>

      {/* Notice */}
      <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, lineHeight: 18, marginBottom: 16 }}>
        You'll get a gentle notification at a steady interval until you stop. Zen Monk can't see how long you spend in each app.
      </Text>

      {/* App selection */}
      <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 10 }}>
        Apps to stay away from
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
        {installed?.length === 0 && (
          <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: C.mutedFg }}>
            No social apps found on this phone.
          </Text>
        )}
        {offered.map((id) => {
          const selected = selectedApps.includes(id);
          return (
            <TouchableOpacity
              key={id}
              onPress={() => toggleApp(id)}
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
              <AppIcon id={id} size={18} />
              <Text style={{
                fontFamily: "HankenGrotesk_500Medium",
                fontSize: 12,
                color: selected ? "#F5F0E8" : C.mutedFg,
              }}>
                {appName(id)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Nudge interval */}
      <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 10 }}>
        Nudge every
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
                fontFamily: "HankenGrotesk_600SemiBold",
                fontSize: 13,
                color: active ? "#F5F0E8" : C.mutedFg,
              }}>
                {mins}m
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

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
          fontFamily: "HankenGrotesk_600SemiBold",
          fontSize: 15,
          color: selectedApps.length > 0 ? "#F5F0E8" : C.mutedFg,
        }}>
          {selectedApps.length === 0
            ? "Select at least one app"
            : `Start guarding ${summary(names(selectedApps))}`}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => openFocusLock(selectedApps)}
        disabled={selectedApps.length === 0}
        style={{
          flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
          borderRadius: 18, paddingVertical: 14, marginTop: 10,
          borderWidth: 1.5, borderColor: C.border,
          opacity: selectedApps.length === 0 ? 0.5 : 1,
        }}
        activeOpacity={0.8}
      >
        <Feather name="lock" size={14} color={C.primary} />
        <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 14, color: C.primary }}>
          Block these apps instead
        </Text>
      </TouchableOpacity>
    </View>
  );
}
