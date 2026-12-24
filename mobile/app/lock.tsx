import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  AppState,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useFocusLock } from "@/hooks/use-focus-lock";
import { useCountdown } from "@/hooks/use-countdown";
import UnlockGate from "@/components/UnlockGate";
import {
  isAccessibilityEnabled,
  canDrawOverlays,
  openAccessibilitySettings,
  openOverlaySettings,
} from "@/lib/native-lock";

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
  { id: "youtube", label: "YouTube", icon: "▶️" },
  { id: "twitter", label: "Twitter / X", icon: "𝕏" },
  { id: "tiktok", label: "TikTok", icon: "🎵" },
  { id: "reddit", label: "Reddit", icon: "👾" },
  { id: "facebook", label: "Facebook", icon: "📘" },
  { id: "snapchat", label: "Snapchat", icon: "👻" },
  { id: "linkedin", label: "LinkedIn", icon: "💼" },
];

const DURATIONS = [
  { minutes: 30, label: "30 min" },
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
  { minutes: 480, label: "8 hours" },
];

const APP_ICONS: Record<string, string> = Object.fromEntries(
  APPS.map((a) => [a.id, a.icon])
);
const APP_NAMES: Record<string, string> = Object.fromEntries(
  APPS.map((a) => [a.id, a.label])
);

export default function FocusLockScreen() {
  const router = useRouter();
  const { apps: requestedApps } = useLocalSearchParams<{ apps?: string }>();
  const { lock, createLock, validateUnlock, unlockEarly, fetchLock } = useFocusLock();
  const countdown = useCountdown(lock?.ends_at);

  const [selectedApps, setSelectedApps] = useState<string[]>(() => {
    // Screen Guard passes the apps picked there
    const requested = requestedApps?.split(",") ?? [];
    const known = APPS.map((a) => a.id).filter((id) => requested.includes(id));
    return known.length > 0 ? known : ["instagram", "youtube"];
  });
  const [selectedDuration, setSelectedDuration] = useState(60);
  const [locking, setLocking] = useState(false);
  const [showUnlockGate, setShowUnlockGate] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);

  // ── Android permission state ──────────────────────────────────────────────
  const [hasAccessibility, setHasAccessibility] = useState(true);
  const [hasOverlay, setHasOverlay] = useState(true);
  const [permChecked, setPermChecked] = useState(false);

  const checkPermissions = useCallback(async () => {
    if (Platform.OS !== "android") {
      setPermChecked(true);
      return;
    }
    const [acc, overlay] = await Promise.all([
      isAccessibilityEnabled(),
      canDrawOverlays(),
    ]);
    setHasAccessibility(acc);
    setHasOverlay(overlay);
    setPermChecked(true);
  }, []);

  useEffect(() => {
    checkPermissions();
    // Re-check every time the user returns to the app (e.g. after enabling a permission)
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") checkPermissions();
    });
    return () => sub.remove();
  }, [checkPermissions]);

  const toggleApp = (id: string) =>
    setSelectedApps((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );

  const handleLock = async () => {
    if (selectedApps.length === 0 || locking) return;
    setLockError(null);
    setLocking(true);
    const error = await createLock(selectedApps, selectedDuration);
    if (error) setLockError(error);
    setLocking(false);
  };

  const activeDurationLabel =
    DURATIONS.find((d) => d.minutes === selectedDuration)?.label ?? "";

  // ── Active lock view ──────────────────────────────────────────────────────────
  if (lock) {
    return (
      <>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}>
              <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, marginLeft: -8 }}>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 18, color: C.mutedFg }}>←</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2, marginBottom: 2 }}>
                  Monk Mode
                </Text>
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 24, color: C.fg }}>
                  Focus Lock
                </Text>
              </View>
              <Text style={{ fontSize: 18 }}>🛡️</Text>
            </View>

            {/* Active lock card */}
            <View style={{
              marginHorizontal: 20, borderRadius: 24, overflow: "hidden", marginBottom: 20,
              backgroundColor: C.primary,
              shadowColor: C.primary, shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.35, shadowRadius: 24, elevation: 20,
            }}>
              <View style={{ padding: 24 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "rgba(255,248,235,0.55)", textTransform: "uppercase", letterSpacing: 2 }}>
                    🛡️ Lock Active
                  </Text>
                </View>

                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 44, color: "#F5F0E8" }}>
                  {countdown}
                </Text>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "rgba(255,248,235,0.45)", marginBottom: 20 }}>
                  remaining
                </Text>

                {/* Locked apps */}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
                  {lock.locked_apps.map((app) => (
                    <View
                      key={app}
                      style={{
                        borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4,
                        flexDirection: "row", alignItems: "center", gap: 6,
                        backgroundColor: "rgba(255,255,255,0.15)",
                      }}
                    >
                      <Text style={{ fontSize: 12 }}>{APP_ICONS[app] ?? "📱"}</Text>
                      <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: "rgba(255,248,235,0.85)" }}>
                        {APP_NAMES[app] ?? app}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Info row */}
                <View style={{
                  flexDirection: "row", justifyContent: "space-between", paddingTop: 16,
                  borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)",
                }}>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "rgba(255,248,235,0.35)" }}>
                    Locked for {lock.duration_minutes} min total
                  </Text>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "rgba(255,248,235,0.35)" }}>
                    Auto-unlocks when time ends
                  </Text>
                </View>
              </View>
            </View>

            {/* Unlock early section */}
            <View style={{ marginHorizontal: 20 }}>
              <View style={{
                borderRadius: 24, padding: 20, marginBottom: 16,
                backgroundColor: C.card,
                borderWidth: 1, borderColor: C.border,
                shadowColor: C.fg, shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.07, shadowRadius: 16, elevation: 6,
              }}>
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 18, color: C.fg, marginBottom: 6 }}>
                  Need to unlock early?
                </Text>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: C.mutedFg, lineHeight: 20, marginBottom: 16 }}>
                  The monk will ask why. Share an honest reason — if it's genuine, the lock opens.
                </Text>
                <TouchableOpacity
                  onPress={() => setShowUnlockGate(true)}
                  style={{
                    borderRadius: 18, paddingVertical: 16, alignItems: "center",
                    flexDirection: "row", justifyContent: "center", gap: 8,
                    backgroundColor: C.primary,
                    shadowColor: C.primary, shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.3, shadowRadius: 14, elevation: 8,
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: "#F5F0E8" }}>
                    🔓 Reflect & Unlock Early
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: C.mutedFg, textAlign: "center", lineHeight: 20 }}>
                You set this lock with intention.{"\n"}The discomfort is temporary — the growth is not.
              </Text>
            </View>
          </ScrollView>
        </SafeAreaView>

        {showUnlockGate && (
          <UnlockGate
            lock={lock}
            onClose={() => setShowUnlockGate(false)}
            onUnlocked={() => {
              setShowUnlockGate(false);
              fetchLock();
            }}
            validateUnlock={validateUnlock}
            unlockEarly={unlockEarly}
          />
        )}
      </>
    );
  }

  // ── Setup view ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, marginLeft: -8 }}>
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 18, color: C.mutedFg }}>←</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2, marginBottom: 2 }}>
              Monk Mode
            </Text>
            <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 24, color: C.fg }}>
              Focus Lock
            </Text>
          </View>
          <Text style={{ fontSize: 18 }}>🛡️</Text>
        </View>

        {/* Android permission gate */}
        {Platform.OS === "android" && permChecked && (!hasAccessibility || !hasOverlay) && (
          <View style={{ marginHorizontal: 20, marginBottom: 24 }}>
            <View style={{
              borderRadius: 20, padding: 20,
              backgroundColor: "#FFF8EB",
              borderWidth: 1.5, borderColor: "#E8A838",
            }}>
              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 18, color: C.fg, marginBottom: 6 }}>
                Permissions Required
              </Text>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: C.mutedFg, lineHeight: 20, marginBottom: 16 }}>
                Focus Lock needs two Android permissions to block apps. Grant both, then return here.
              </Text>

              {!hasAccessibility && (
                <TouchableOpacity
                  onPress={openAccessibilitySettings}
                  style={{
                    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16,
                    backgroundColor: C.primary, marginBottom: 10,
                    flexDirection: "row", alignItems: "center", gap: 10,
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontSize: 16 }}>♿</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: "#F5F0E8" }}>
                      Enable Accessibility Service
                    </Text>
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "rgba(245,240,232,0.65)", marginTop: 2 }}>
                      Find "Zen Monk" and turn it on
                    </Text>
                  </View>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: "rgba(245,240,232,0.65)" }}>→</Text>
                </TouchableOpacity>
              )}

              {!hasOverlay && (
                <TouchableOpacity
                  onPress={openOverlaySettings}
                  style={{
                    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16,
                    backgroundColor: hasAccessibility ? C.primary : C.muted,
                    flexDirection: "row", alignItems: "center", gap: 10,
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={{ fontSize: 16 }}>🖼️</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: hasAccessibility ? "#F5F0E8" : C.mutedFg }}>
                      Allow Display Over Other Apps
                    </Text>
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: hasAccessibility ? "rgba(245,240,232,0.65)" : C.mutedFg, marginTop: 2 }}>
                      Required to show the lock screen overlay
                    </Text>
                  </View>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: hasAccessibility ? "rgba(245,240,232,0.65)" : C.mutedFg }}>→</Text>
                </TouchableOpacity>
              )}

              {hasAccessibility && !hasOverlay && (
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "#9A7C2A", marginTop: 10, textAlign: "center" }}>
                  Accessibility granted. Now allow overlay permission above.
                </Text>
              )}
            </View>
          </View>
        )}

        {/* App selector */}
        <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
          <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2, marginBottom: 12 }}>
            Apps to lock
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {APPS.map((app) => {
              const selected = selectedApps.includes(app.id);
              return (
                <TouchableOpacity
                  key={app.id}
                  onPress={() => toggleApp(app.id)}
                  style={{
                    width: "47%", flexDirection: "row", alignItems: "center", gap: 12,
                    borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14,
                    backgroundColor: selected ? C.primary : C.card,
                    borderWidth: 1.5,
                    borderColor: selected ? C.primary : C.border,
                    shadowColor: C.fg, shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontSize: 18 }}>{app.icon}</Text>
                  <Text style={{
                    fontFamily: "DMSans_500Medium", fontSize: 13,
                    color: selected ? "#F5F0E8" : C.fg,
                  }}>
                    {app.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Duration selector */}
        <View style={{ paddingHorizontal: 20, marginBottom: 32 }}>
          <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2, marginBottom: 12 }}>
            Duration
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {DURATIONS.map((d) => {
              const active = selectedDuration === d.minutes;
              return (
                <TouchableOpacity
                  key={d.minutes}
                  onPress={() => setSelectedDuration(d.minutes)}
                  style={{
                    borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10,
                    backgroundColor: active ? C.primary : C.card,
                    borderWidth: 1.5,
                    borderColor: active ? C.primary : C.border,
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{
                    fontFamily: "DMSans_500Medium", fontSize: 13,
                    color: active ? "#F5F0E8" : C.mutedFg,
                  }}>
                    {d.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* CTA */}
        <View style={{ paddingHorizontal: 20 }}>
          {lockError && (
            <View style={{
              borderRadius: 12, padding: 12, marginBottom: 12,
              backgroundColor: "#FFF0F0", borderWidth: 1, borderColor: "#E87070",
            }}>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: "#8B2020", textAlign: "center" }}>
                {lockError}
              </Text>
            </View>
          )}

          {(() => {
            const permsMissing = Platform.OS === "android" && permChecked && (!hasAccessibility || !hasOverlay);
            const disabled = selectedApps.length === 0 || locking || permsMissing;
            return (
              <TouchableOpacity
                onPress={handleLock}
                disabled={disabled}
                style={{
                  borderRadius: 18, paddingVertical: 18, alignItems: "center",
                  flexDirection: "row", justifyContent: "center", gap: 8,
                  backgroundColor: disabled ? C.muted : C.primary,
                  shadowColor: C.primary, shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: !disabled ? 0.36 : 0,
                  shadowRadius: 16, elevation: !disabled ? 10 : 0,
                }}
                activeOpacity={0.85}
              >
                {locking ? (
                  <ActivityIndicator size="small" color="#F5F0E8" />
                ) : (
                  <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: disabled ? C.mutedFg : "#F5F0E8" }}>
                    {permsMissing ? "⚠️ Permissions Required" : `🔒 Lock for ${activeDurationLabel}`}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })()}

          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, textAlign: "center", marginTop: 16, lineHeight: 20 }}>
            Apps unlock automatically when the timer ends.{"\n"}
            Unlocking early requires a reflection with the monk.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
