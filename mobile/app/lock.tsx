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
import { useSocialApps } from "@/hooks/use-social-apps";
import AccessibilityConsent from "@/components/AccessibilityConsent";
import AppIcon from "@/components/AppIcon";
import UnlockGate from "@/components/UnlockGate";
import { appName, pickedApps } from "@/lib/app-names";
import {
  hasUsageAccess,
  isAccessibilityEnabled,
  isAccessibilityServiceOn,
  openAccessibilitySettings,
  openUsageAccessSettings,
  setAccessibilityConsent,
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

const USUAL_APPS = ["instagram", "youtube"];

const DURATIONS = [
  { minutes: 30, label: "30 min" },
  { minutes: 60, label: "1 hour" },
  { minutes: 120, label: "2 hours" },
  { minutes: 240, label: "4 hours" },
  { minutes: 480, label: "8 hours" },
];

export default function FocusLockScreen() {
  const router = useRouter();
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));
  const { apps: requestedApps } = useLocalSearchParams<{ apps?: string }>();
  const { lock, createLock, validateUnlock, unlockEarly, fetchLock } = useFocusLock();
  const countdown = useCountdown(lock?.ends_at);

  const installed = useSocialApps();
  const offered = installed?.map((app) => app.id) ?? [];
  // Screen Guard passes the apps picked there
  const [picked, setPicked] = useState<string[] | null>(() => requestedApps?.split(",") ?? null);
  const selectedApps = pickedApps(offered, picked, USUAL_APPS);
  const [selectedDuration, setSelectedDuration] = useState(60);
  const [locking, setLocking] = useState(false);
  const [showUnlockGate, setShowUnlockGate] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);

  // ── Android permission state ──────────────────────────────────────────────
  const [hasAccessibility, setHasAccessibility] = useState(true);
  const [canSeeOpening, setCanSeeOpening] = useState(true);
  const [permChecked, setPermChecked] = useState(false);

  const checkPermissions = useCallback(async () => {
    if (Platform.OS !== "android") {
      setPermChecked(true);
      return;
    }
    setHasAccessibility(await isAccessibilityEnabled());
    setCanSeeOpening(await hasUsageAccess());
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

  const [askingConsent, setAskingConsent] = useState(false);
  const agreeToAccessibility = async () => {
    setAskingConsent(false);
    await setAccessibilityConsent(true);
    if (await isAccessibilityServiceOn()) await checkPermissions();
    else await openAccessibilitySettings();
  };

  const toggleApp = (id: string) =>
    setPicked(selectedApps.includes(id) ? selectedApps.filter((a) => a !== id) : [...selectedApps, id]);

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
              <TouchableOpacity onPress={leave} accessibilityRole="button" accessibilityLabel="Back" style={{ padding: 8, marginLeft: -8 }}>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 18, color: C.mutedFg }}>←</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 2 }}>
                  Monk mode
                </Text>
                <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 24, color: C.fg }}>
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
                  <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "rgba(255,248,235,0.55)" }}>
                    🛡️ Lock active
                  </Text>
                </View>

                <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 44, letterSpacing: -1.1, fontVariant: ["tabular-nums"], color: "#F5F0E8" }}>
                  {countdown}
                </Text>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "rgba(255,248,235,0.45)", marginBottom: 20 }}>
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
                      <AppIcon id={app} size={16} />
                      <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "rgba(255,248,235,0.85)" }}>
                        {appName(app)}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Info row */}
                <View style={{
                  flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12, rowGap: 4, paddingTop: 16,
                  borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)",
                }}>
                  <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "rgba(255,248,235,0.35)" }}>
                    Locked for {lock.duration_minutes} min total
                  </Text>
                  <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "rgba(255,248,235,0.35)" }}>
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
                <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 18, color: C.fg, marginBottom: 6 }}>
                  Need to unlock early?
                </Text>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: C.mutedFg, lineHeight: 20, marginBottom: 16 }}>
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
                  <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 14, color: "#F5F0E8" }}>
                    🔓 Reflect & Unlock Early
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, textAlign: "center", lineHeight: 20 }}>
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
      <AccessibilityConsent
        visible={askingConsent}
        onAgree={agreeToAccessibility}
        onDecline={() => setAskingConsent(false)}
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}>
          <TouchableOpacity onPress={leave} accessibilityRole="button" accessibilityLabel="Back" style={{ padding: 8, marginLeft: -8 }}>
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 18, color: C.mutedFg }}>←</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 2 }}>
              Monk mode
            </Text>
            <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 24, color: C.fg }}>
              Focus Lock
            </Text>
          </View>
          <Text style={{ fontSize: 18 }}>🛡️</Text>
        </View>

        {/* Android permission gate */}
        {Platform.OS === "android" && permChecked && !hasAccessibility && (
          <View style={{ marginHorizontal: 20, marginBottom: 24 }}>
            <View style={{
              borderRadius: 20, padding: 20,
              backgroundColor: "#FFF8EB",
              borderWidth: 1.5, borderColor: "#E8A838",
            }}>
              <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 18, color: C.fg, marginBottom: 6 }}>
                Permission Required
              </Text>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: C.mutedFg, lineHeight: 20, marginBottom: 16 }}>
                Focus Lock needs one Android permission to block apps. Turn it on, then return here.
              </Text>

              <TouchableOpacity
                onPress={() => setAskingConsent(true)}
                style={{
                  borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16,
                  backgroundColor: C.primary, marginBottom: 10,
                  flexDirection: "row", alignItems: "center", gap: 10,
                }}
                activeOpacity={0.85}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 13, color: "#F5F0E8" }}>
                    Enable Accessibility Service
                  </Text>
                  <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "rgba(245,240,232,0.65)", marginTop: 2 }}>
                    See what it&apos;s used for, then turn on &quot;Zen Monk&quot;
                  </Text>
                </View>
                <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "rgba(245,240,232,0.65)" }}>→</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Works without it, only slower, so it doesn't block the lock */}
        {Platform.OS === "android" && permChecked && hasAccessibility && !canSeeOpening && (
          <TouchableOpacity
            onPress={openUsageAccessSettings}
            accessibilityRole="button"
            activeOpacity={0.85}
            style={{
              marginHorizontal: 20, marginBottom: 24, borderRadius: 20, padding: 20,
              flexDirection: "row", alignItems: "center", gap: 12,
              backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 18, color: C.fg, marginBottom: 6 }}>
                Cover apps faster
              </Text>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: C.mutedFg, lineHeight: 20 }}>
                A locked app can show for a few seconds the first time you open it. Turn on Usage access for Zen Monk to
                cover it straight away. It's only used during a lock and stays on your phone.
              </Text>
            </View>
            <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 16, color: C.primary }}>→</Text>
          </TouchableOpacity>
        )}

        {/* App selector */}
        <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
          <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 12 }}>
            Apps to lock
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {installed?.length === 0 && (
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: C.mutedFg, lineHeight: 20 }}>
                No social apps found on this phone, so there's nothing to lock.
              </Text>
            )}
            {offered.map((id) => {
              const selected = selectedApps.includes(id);
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => toggleApp(id)}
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
                  <AppIcon id={id} size={26} />
                  <Text style={{
                    flex: 1, fontFamily: "HankenGrotesk_500Medium", fontSize: 13,
                    color: selected ? "#F5F0E8" : C.fg,
                  }}>
                    {appName(id)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Duration selector */}
        <View style={{ paddingHorizontal: 20, marginBottom: 32 }}>
          <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 12 }}>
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
                    fontFamily: "HankenGrotesk_500Medium", fontSize: 13,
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
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: "#8B2020", textAlign: "center" }}>
                {lockError}
              </Text>
            </View>
          )}

          {(() => {
            const permsMissing = Platform.OS === "android" && permChecked && !hasAccessibility;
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
                  <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: disabled ? C.mutedFg : "#F5F0E8" }}>
                    {permsMissing ? "⚠️ Permission Required" : `🔒 Lock for ${activeDurationLabel}`}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })()}

          <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, textAlign: "center", marginTop: 16, lineHeight: 20 }}>
            Apps unlock automatically when the timer ends.{"\n"}
            Unlocking early requires a reflection with the monk.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
