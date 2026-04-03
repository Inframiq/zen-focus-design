import React, { useState, useEffect } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Alert, Switch,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { useDiscipline, DISCIPLINE_CONFIG, DisciplineMode } from "@/lib/discipline-context";

const C = {
  bg: "#F8F6F3", card: "#F5F0E8", muted: "#EAE3DA",
  mutedFg: "#6D6B80", fg: "#171534", primary: "#221B6B",
  accent: "#C59B35", border: "#E3DAD0",
};

const PRO_FEATURES: Array<{ icon: React.ComponentProps<typeof Feather>["name"]; label: string }> = [
  { icon: "message-circle", label: "Unlimited AI Coaching" },
  { icon: "trending-up",    label: "Full Attention Ladder — All 5 Levels" },
  { icon: "zap",            label: "Behavior Insights & Advanced Analytics" },
  { icon: "star",           label: "Deep Focus Monk Mode" },
];

const LOCKED_FEATURES = [
  "Unlimited AI Coaching",
  "Full Attention Ladder — Level 4 & 5",
  "Behavior Insights & Advanced Analytics",
  "Deep Focus Monk Mode",
];

const MOCK_IS_PRO = false;
const MOCK_AI_USED = 2;
const MOCK_AI_LIMIT = 3;
const MOCK_PLAN = "Pro Monthly";
const MOCK_RENEWAL = "Apr 12, 2026";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, session, signOut } = useAuth();
  const { mode, changesLeft, changeMode } = useDiscipline();
  const [dbDisplayName, setDbDisplayName] = useState<string | null>(null);
  const [isPro, setIsPro] = useState(MOCK_IS_PRO);
  const [aiUsed] = useState(MOCK_AI_USED);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [notifications, setNotifications] = useState({ morning: true, evening: true, focus: false });

  const aiLimit = MOCK_AI_LIMIT;
  const depleted = aiUsed >= aiLimit;
  const canChange = changesLeft > 0;

  useEffect(() => {
    if (!session?.access_token) return;
    apiFetch("/users/me", session.access_token)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.display_name) setDbDisplayName(d.display_name); })
      .catch(() => {});
  }, [session]);

  const displayName =
    dbDisplayName ||
    (user?.user_metadata?.display_name as string) ||
    user?.email?.split("@")[0] || "User";
  const email = user?.email ?? "";
  const MAX_DAILY = 2;

  const handleSignOut = () => {
    Alert.alert("Sign out", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]);
  };

  const handleModeChange = (next: DisciplineMode) => {
    if (next === mode) return;
    const ok = changeMode(next);
    if (!ok) Alert.alert("Limit reached", "You can only change discipline mode twice per day.", [{ text: "OK" }]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>

          {/* Header */}
          <View style={{ paddingHorizontal: 24, paddingTop: 32, paddingBottom: 8 }}>
            <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 28, color: C.fg }}>
              Profile
            </Text>
          </View>

          <View style={{ paddingHorizontal: 20, gap: 14, marginTop: 16 }}>

            {/* ── User card ─────────────────────────────────── */}
            <TouchableOpacity
              onPress={() => router.push("/account")}
              style={{
                backgroundColor: C.card, borderRadius: 20, padding: 20,
                flexDirection: "row", alignItems: "center", gap: 16,
                shadowColor: C.primary, shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
              }}
              activeOpacity={0.9}
            >
              <LinearGradient
                colors={["hsl(235,55%,28%)", "hsl(235,40%,45%)"]}
                style={{
                  width: 56, height: 56, borderRadius: 28,
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Feather name="user" size={22} color="#F8F6F3" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 18, color: C.fg }}>
                  {displayName}
                </Text>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, marginTop: 1 }}>
                  {email}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={C.mutedFg} />
            </TouchableOpacity>

            {/* ── Subscription ──────────────────────────────── */}
            {isPro ? (
              /* Pro card */
              <LinearGradient
                colors={["hsl(235,55%,16%)", "hsl(248,50%,24%)", "hsl(262,45%,30%)"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ borderRadius: 24, padding: 20, overflow: "hidden" }}
              >
                {/* Ambient glow */}
                <View style={{
                  position: "absolute", top: -32, right: -32,
                  width: 160, height: 160, borderRadius: 80,
                  backgroundColor: "rgba(197,155,53,0.2)",
                }} />

                {/* Header */}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <View style={{ backgroundColor: "hsl(42,65%,52%)", borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 10, color: "#FFFFFF", letterSpacing: 1.2 }}>PRO</Text>
                  </View>
                  <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: "#FFFFFF" }}>{MOCK_PLAN}</Text>
                  <View style={{ marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#4ADE80" }} />
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "rgba(255,255,255,0.5)" }}>Active</Text>
                  </View>
                </View>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "rgba(255,255,255,0.35)", marginBottom: 20 }}>
                  Train Your Attention
                </Text>

                {/* Features */}
                <View style={{ gap: 10, marginBottom: 20 }}>
                  {PRO_FEATURES.map(({ label }) => (
                    <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Feather name="check" size={14} color="hsl(42,65%,52%)" />
                      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: "rgba(255,255,255,0.7)" }}>{label}</Text>
                    </View>
                  ))}
                </View>

                {/* Footer */}
                <View style={{
                  flexDirection: "row", alignItems: "center", paddingTop: 16,
                  borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)",
                }}>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "rgba(255,255,255,0.35)" }}>
                    Renews {MOCK_RENEWAL}
                  </Text>
                  <TouchableOpacity onPress={() => setIsPro(false)} style={{ marginLeft: "auto" }}>
                    <Text style={{
                      fontFamily: "DMSans_400Regular", fontSize: 11,
                      color: "rgba(255,255,255,0.35)", textDecorationLine: "underline",
                    }}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            ) : (
              /* Free card */
              <View style={{
                backgroundColor: C.card, borderRadius: 20, padding: 20,
                shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
              }}>
                {/* Plan badge row */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                  <View style={{ backgroundColor: C.muted, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 10, color: C.mutedFg, letterSpacing: 1 }}>FREE</Text>
                  </View>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg }}>Build Awareness</Text>
                </View>

                {/* AI Messages Today */}
                <View style={{ marginBottom: 16 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Feather name="message-circle" size={14} color={C.mutedFg} />
                      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.fg }}>AI Messages Today</Text>
                    </View>
                    <Text style={{
                      fontFamily: "DMSans_600SemiBold", fontSize: 12,
                      color: depleted ? "#EF4444" : C.fg,
                    }}>
                      {aiUsed} / {aiLimit}
                    </Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: C.muted, overflow: "hidden" }}>
                    <View style={{
                      height: 6, borderRadius: 3,
                      width: `${(aiUsed / aiLimit) * 100}%` as any,
                      backgroundColor: depleted ? "#EF4444" : C.primary,
                    }} />
                  </View>
                  {depleted && (
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 10, color: "#EF4444", marginTop: 4 }}>
                      Daily limit reached. Resets at midnight.
                    </Text>
                  )}
                </View>

                {/* Locked features */}
                <View style={{ gap: 8, marginBottom: 20 }}>
                  {LOCKED_FEATURES.map((feat) => (
                    <View key={feat} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Feather name="lock" size={12} color={C.mutedFg} />
                      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg }}>{feat}</Text>
                    </View>
                  ))}
                </View>

                {/* Upgrade CTA */}
                <TouchableOpacity
                  onPress={() => setShowUpgrade(true)}
                  activeOpacity={0.85}
                  style={{ borderRadius: 16, overflow: "hidden" }}
                >
                  <LinearGradient
                    colors={["hsl(235,55%,24%)", "hsl(248,48%,38%)", "hsl(262,42%,44%)"]}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={{ paddingVertical: 14, alignItems: "center" }}
                  >
                    <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: "#FFFFFF" }}>Upgrade to Pro</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}

            {/* ── Discipline Mode ───────────────────────────── */}
            <View style={{
              backgroundColor: C.card, borderRadius: 20, padding: 20,
              shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Feather name="shield" size={16} color={C.primary} />
                  <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 16, color: C.fg }}>Discipline Mode</Text>
                </View>
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 11, color: canChange ? C.mutedFg : "#8B3A1A" }}>
                  {canChange ? `${changesLeft} change${changesLeft !== 1 ? "s" : ""} left today` : "Locked until tomorrow"}
                </Text>
              </View>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: C.mutedFg, marginBottom: 16 }}>
                Affects Screen Guard nudge frequency. Max {MAX_DAILY} changes per day.
              </Text>
              <View style={{ gap: 8 }}>
                {(["gentle", "balanced", "strict"] as DisciplineMode[]).map((m) => {
                  const cfg = DISCIPLINE_CONFIG[m];
                  const isActive = mode === m;
                  const disabled = !canChange && !isActive;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => handleModeChange(m)}
                      disabled={disabled}
                      style={{
                        borderRadius: 14, padding: 14,
                        backgroundColor: isActive ? `${cfg.color}14` : disabled ? "rgba(0,0,0,0.03)" : C.muted + "80",
                        borderWidth: isActive ? 1 : 0,
                        borderColor: isActive ? `${cfg.color}45` : "transparent",
                        opacity: disabled ? 0.5 : 1,
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: isActive ? cfg.color : C.fg }}>
                          {cfg.label}
                        </Text>
                        {isActive && (
                          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 10, color: cfg.color, textTransform: "uppercase", letterSpacing: 1 }}>
                            Active
                          </Text>
                        )}
                      </View>
                      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, marginTop: 2 }}>
                        {cfg.desc}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* ── Notifications ─────────────────────────────── */}
            <View style={{
              backgroundColor: C.card, borderRadius: 20, padding: 20,
              shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
                <Feather name="bell" size={16} color={C.primary} />
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 16, color: C.fg }}>Notifications</Text>
              </View>
              <View style={{ gap: 16 }}>
                {[
                  { key: "morning", label: "Morning focus reminder" },
                  { key: "evening", label: "Evening reflection reminder" },
                  { key: "focus",   label: "Focus session alerts" },
                ].map((item) => (
                  <View key={item.key} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.fg }}>{item.label}</Text>
                    <Switch
                      value={notifications[item.key as keyof typeof notifications]}
                      onValueChange={(v) => setNotifications((p) => ({ ...p, [item.key]: v }))}
                      trackColor={{ false: C.muted, true: C.primary }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                ))}
              </View>
            </View>

            {/* ── Privacy ───────────────────────────────────── */}
            <View style={{
              backgroundColor: C.card, borderRadius: 20, padding: 20,
              shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <Feather name="lock" size={16} color={C.primary} />
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 16, color: C.fg }}>Privacy</Text>
              </View>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: C.mutedFg, lineHeight: 20 }}>
                Your focus data stays private and secure. AI Monk processes insights on-device and never shares your personal data.
              </Text>
            </View>

            {/* ── Sign out ──────────────────────────────────── */}
            <TouchableOpacity
              onPress={handleSignOut}
              style={{
                flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
                paddingVertical: 16, borderRadius: 18,
                backgroundColor: "rgba(239,68,68,0.06)",
                borderWidth: 1, borderColor: "rgba(239,68,68,0.2)",
              }}
              activeOpacity={0.8}
            >
              <Feather name="log-out" size={16} color="#EF4444" />
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: "#EF4444" }}>Sign Out</Text>
            </TouchableOpacity>

          </View>
        </ScrollView>

        {/* ── Upgrade sheet ─────────────────────────────────────────── */}
        {showUpgrade && (
          <View style={{ position: "absolute", inset: 0 } as any}>
            <TouchableOpacity
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.4)" }}
              onPress={() => setShowUpgrade(false)} activeOpacity={1}
            />
            <View style={{
              position: "absolute", bottom: 0, left: 0, right: 0,
              backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28,
              paddingHorizontal: 24, paddingTop: 16, paddingBottom: 40,
            }}>
              <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.border, alignSelf: "center", marginBottom: 24 }} />
              <TouchableOpacity onPress={() => setShowUpgrade(false)} style={{ position: "absolute", top: 16, right: 20, padding: 4 }}>
                <Feather name="x" size={16} color={C.mutedFg} />
              </TouchableOpacity>

              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 26, color: C.fg, marginBottom: 4 }}>Upgrade to Pro</Text>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg, marginBottom: 28 }}>
                Train your attention. Build real discipline.
              </Text>

              {/* Monthly plan */}
              <TouchableOpacity
                onPress={() => { setIsPro(true); setShowUpgrade(false); }}
                activeOpacity={0.9}
                style={{ borderRadius: 20, overflow: "hidden", marginBottom: 12 }}
              >
                <LinearGradient
                  colors={["hsl(235,55%,24%)", "hsl(248,48%,38%)", "hsl(262,42%,44%)"]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={{ padding: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                >
                  <View>
                    <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: "#FFFFFF" }}>Pro Monthly</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 28, color: "#FFFFFF" }}>
                      $8<Text style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", fontFamily: "DMSans_400Regular" }}> / month</Text>
                    </Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>

              {/* Annual plan */}
              <TouchableOpacity
                onPress={() => { setIsPro(true); setShowUpgrade(false); }}
                activeOpacity={0.9}
                style={{ borderRadius: 20, overflow: "hidden", marginBottom: 24 }}
              >
                <LinearGradient
                  colors={["hsl(235,55%,24%)", "hsl(248,48%,38%)", "hsl(262,42%,44%)"]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={{ padding: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                >
                  <View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: "#FFFFFF" }}>Pro Annual</Text>
                      <View style={{ backgroundColor: "hsl(42,65%,52%)", borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 10, color: "#FFFFFF" }}>Save 37%</Text>
                      </View>
                    </View>
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>
                      $5 / month effective
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 28, color: "#FFFFFF" }}>
                      $60<Text style={{ fontSize: 13, color: "rgba(255,255,255,0.6)", fontFamily: "DMSans_400Regular" }}> / year</Text>
                    </Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>

              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, textAlign: "center" }}>
                Cancel anytime. No hidden fees.
              </Text>
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}
