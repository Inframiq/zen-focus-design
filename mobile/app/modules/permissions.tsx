import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  isAccessibilityEnabled,
  canDrawOverlays,
  openAccessibilitySettings,
  openOverlaySettings,
  requestFamilyControlsAuth,
  getFamilyControlsStatus,
} from "@/lib/native-lock";

const C = {
  bg: "#F8F6F3", card: "#F5F0E8", muted: "#EAE3DA",
  mutedFg: "#6D6B80", fg: "#171534", primary: "#221B6B",
  accent: "#C59B35", border: "#E3DAD0",
};

interface PermissionItem {
  id: string;
  title: string;
  desc: string;
  check: () => Promise<boolean>;
  open: () => Promise<void>;
}

const ANDROID_PERMISSIONS: PermissionItem[] = [
  {
    id: "accessibility",
    title: "Accessibility Service",
    desc: "Detects when a locked app is opened and shows the Monk Gate overlay.",
    check: isAccessibilityEnabled,
    open: openAccessibilitySettings,
  },
  {
    id: "overlay",
    title: "Draw Over Other Apps",
    desc: "Allows Zen Focus to show the full-screen Monk Gate when a locked app is detected.",
    check: canDrawOverlays,
    open: openOverlaySettings,
  },
];

export default function PermissionsScreen() {
  const router = useRouter();
  const [statuses, setStatuses] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const checkAll = async () => {
    setLoading(true);
    if (Platform.OS === "android") {
      const results: Record<string, boolean> = {};
      for (const p of ANDROID_PERMISSIONS) {
        results[p.id] = await p.check();
      }
      setStatuses(results);
    } else if (Platform.OS === "ios") {
      const status = await getFamilyControlsStatus();
      setStatuses({ familyControls: status === "approved" });
    }
    setLoading(false);
  };

  useEffect(() => { checkAll(); }, []);

  const allGranted =
    Platform.OS === "android"
      ? ANDROID_PERMISSIONS.every((p) => statuses[p.id])
      : statuses.familyControls === true;

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color={C.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 28, paddingBottom: 24 }}>
          <Text style={{ fontSize: 36, marginBottom: 16 }}>🛡️</Text>
          <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 28, color: C.fg, marginBottom: 8 }}>
            Enable App Blocking
          </Text>
          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg, lineHeight: 22 }}>
            To block locked apps system-wide, Zen Focus needs a few permissions.
            These are only used to show the Monk Gate when you try to open a locked app.
          </Text>
        </View>

        {/* Android permissions */}
        {Platform.OS === "android" && (
          <View style={{ paddingHorizontal: 20, gap: 16, marginBottom: 24 }}>
            {ANDROID_PERMISSIONS.map((p) => (
              <View
                key={p.id}
                style={{
                  borderRadius: 20, padding: 20,
                  backgroundColor: C.card,
                  borderWidth: 1.5,
                  borderColor: statuses[p.id] ? "#16A34A" : C.border,
                  shadowColor: C.fg, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 12, elevation: 4,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: C.fg }}>
                    {p.title}
                  </Text>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: statuses[p.id] ? "#16A34A" : C.mutedFg }}>
                    {statuses[p.id] ? "✓ Granted" : "Not granted"}
                  </Text>
                </View>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, lineHeight: 18, marginBottom: statuses[p.id] ? 0 : 12 }}>
                  {p.desc}
                </Text>
                {!statuses[p.id] && (
                  <TouchableOpacity
                    onPress={async () => { await p.open(); setTimeout(checkAll, 1500); }}
                    style={{
                      alignSelf: "flex-start", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8,
                      backgroundColor: C.primary,
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: "#F5F0E8" }}>
                      Open Settings →
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {/* iOS Family Controls */}
        {Platform.OS === "ios" && (
          <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
            <View style={{
              borderRadius: 20, padding: 20,
              backgroundColor: C.card,
              borderWidth: 1.5,
              borderColor: statuses.familyControls ? "#16A34A" : C.border,
              shadowColor: C.fg, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 12, elevation: 4,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: C.fg }}>
                  Screen Time (Family Controls)
                </Text>
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: statuses.familyControls ? "#16A34A" : C.mutedFg }}>
                  {statuses.familyControls ? "✓ Approved" : "Not approved"}
                </Text>
              </View>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, lineHeight: 18, marginBottom: statuses.familyControls ? 0 : 12 }}>
                Uses Apple's Screen Time API to show a shield when locked apps are opened. Your data stays private — no content is read.
              </Text>
              {!statuses.familyControls && (
                <TouchableOpacity
                  onPress={async () => { await requestFamilyControlsAuth(); setTimeout(checkAll, 1000); }}
                  style={{
                    alignSelf: "flex-start", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8,
                    backgroundColor: C.primary,
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: "#F5F0E8" }}>
                    Grant Access →
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Continue */}
        <View style={{ paddingHorizontal: 20 }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              borderRadius: 18, paddingVertical: 18, alignItems: "center",
              backgroundColor: allGranted ? C.primary : C.muted,
              shadowColor: allGranted ? C.primary : "transparent",
              shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 14, elevation: allGranted ? 8 : 0,
            }}
            activeOpacity={0.85}
          >
            <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: allGranted ? "#F5F0E8" : C.mutedFg }}>
              {allGranted ? "All set — go back" : "Continue without full blocking"}
            </Text>
          </TouchableOpacity>
          {!allGranted && (
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, textAlign: "center", marginTop: 12, lineHeight: 18 }}>
              Without these permissions, Focus Lock still works — you'll receive
              notifications, but the Monk Gate overlay won't appear.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
