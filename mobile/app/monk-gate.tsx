import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, useRouter } from "expo-router";
import ReportReply from "@/components/ReportReply";
import { useFocusLock } from "@/hooks/use-focus-lock";
import { appName } from "@/lib/app-names";
import { MAX_REASON } from "@/lib/lock-status";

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

type Step = "blocked" | "typing" | "evaluating" | "approved" | "declined";

export default function MonkGateScreen() {
  const router = useRouter();
  const { lock, loading, validateUnlock, unlockEarly, fetchLock } = useFocusLock();
  const [step, setStep] = useState<Step>("blocked");
  const [reason, setReason] = useState("");
  const [monkMessage, setMonkMessage] = useState("");
  const [fromMonk, setFromMonk] = useState(true);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockFailed, setUnlockFailed] = useState(false);

  if (!lock) return loading ? null : <Redirect href="/(tabs)" />;

  const appsList = lock.locked_apps
    .map(appName)
    .join(", ");

  const handleSubmit = async () => {
    if (!reason.trim()) return;
    setStep("evaluating");
    const result = await validateUnlock(reason.trim());
    setMonkMessage(result.message);
    setFromMonk(!result.failed);
    setStep(result.approved ? "approved" : "declined");
  };

  const handleUnlock = async () => {
    if (unlocking) return;
    setUnlocking(true);
    setUnlockFailed(false);
    const ok = await unlockEarly(reason);
    setUnlocking(false);
    setUnlockFailed(!ok);
    if (ok) {
      await fetchLock();
      router.replace("/(tabs)");
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24 }}
      >
        {/* Monk icon */}
        <View style={{ alignItems: "center", marginBottom: 32 }}>
          <Text style={{ fontSize: 72 }}>🧘</Text>
        </View>

        {step === "blocked" && (
          <View style={{ alignItems: "center" }}>
            <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 26, color: C.fg, textAlign: "center", marginBottom: 12 }}>
              {appsList} {lock.locked_apps.length === 1 ? "is" : "are"} locked
            </Text>
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg, textAlign: "center", lineHeight: 24, marginBottom: 32 }}>
              You set this lock with intention. The discomfort is temporary —
              the growth is not.{"\n\n"}
              To unlock early, reflect honestly with the monk.
            </Text>
            <TouchableOpacity
              onPress={() => setStep("typing")}
              style={{
                borderRadius: 18, paddingVertical: 16, paddingHorizontal: 40, marginBottom: 16,
                backgroundColor: C.primary,
                shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 14, elevation: 8,
              }}
              activeOpacity={0.85}
            >
              <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "#F5F0E8" }}>
                Reflect & Unlock
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.replace("/(tabs)")} style={{ paddingVertical: 12 }} activeOpacity={0.7}>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>
                Stay focused — go home
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === "typing" && (
          <View>
            <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 22, color: C.fg, marginBottom: 8 }}>
              Why do you need to unlock?
            </Text>
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: C.mutedFg, lineHeight: 20, marginBottom: 16 }}>
              Be honest. The monk sees through pretense.
            </Text>
            <TextInput
              style={{
                backgroundColor: C.card, color: C.fg, borderRadius: 18,
                paddingHorizontal: 16, paddingVertical: 14, fontSize: 14,
                borderWidth: 1.5, borderColor: C.border,
                fontFamily: "HankenGrotesk_400Regular", minHeight: 120,
                textAlignVertical: "top", marginBottom: 16,
              }}
              placeholder="Share your reason..."
              placeholderTextColor={C.mutedFg}
              multiline
              value={reason}
              onChangeText={setReason}
                maxLength={MAX_REASON}
              autoFocus
            />
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={!reason.trim()}
              style={{
                borderRadius: 18, paddingVertical: 16, alignItems: "center",
                backgroundColor: reason.trim() ? C.primary : C.muted,
                shadowColor: reason.trim() ? C.primary : "transparent",
                shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: reason.trim() ? 6 : 0,
              }}
              activeOpacity={0.85}
            >
              <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: reason.trim() ? "#F5F0E8" : C.mutedFg }}>
                Ask the monk
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === "evaluating" && (
          <View style={{ alignItems: "center" }}>
            <ActivityIndicator size="large" color={C.primary} />
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg, marginTop: 16 }}>
              The monk considers your words...
            </Text>
          </View>
        )}

        {step === "approved" && (
          <View>
            <View style={{
              backgroundColor: "rgba(22,163,74,0.08)", borderRadius: 20, padding: 20, marginBottom: 16,
              borderWidth: 1.5, borderColor: "rgba(22,163,74,0.3)",
            }}>
              <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "#16A34A", marginBottom: 8 }}>
                Monk's response
              </Text>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.fg, lineHeight: 22 }}>
                {monkMessage}
              </Text>
              <ReportReply source="unlock" content={monkMessage} />
            </View>
            {unlockFailed && (
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "#DC2626", textAlign: "center", marginBottom: 10 }}>
                Your apps couldn't be unlocked. Check your connection and try again.
              </Text>
            )}
            <TouchableOpacity
              onPress={handleUnlock}
              disabled={unlocking}
              style={{
                borderRadius: 18, paddingVertical: 16, alignItems: "center", marginBottom: 10,
                backgroundColor: "#16A34A",
                shadowColor: "#16A34A", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
              }}
              activeOpacity={0.85}
            >
              <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "white" }}>
                Unlock Apps
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.replace("/(tabs)")} style={{ paddingVertical: 12, alignItems: "center" }}>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>
                Keep them locked
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === "declined" && (
          <View>
            <View style={{
              backgroundColor: "rgba(197,155,53,0.08)", borderRadius: 20, padding: 20, marginBottom: 16,
              borderWidth: 1.5, borderColor: "rgba(197,155,53,0.35)",
            }}>
              <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.accent, marginBottom: 8 }}>
                {fromMonk ? "Monk's response" : "Couldn't ask the monk"}
              </Text>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.fg, lineHeight: 22 }}>
                {monkMessage}
              </Text>
              {fromMonk && <ReportReply source="unlock" content={monkMessage} />}
            </View>
            <TouchableOpacity
              onPress={() => { setStep("typing"); if (fromMonk) setReason(""); }}
              style={{
                borderRadius: 18, paddingVertical: 16, alignItems: "center", marginBottom: 10,
                backgroundColor: C.primary,
                shadowColor: C.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
              }}
              activeOpacity={0.85}
            >
              <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "#F5F0E8" }}>
                {fromMonk ? "Try again with a real reason" : "Try again"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.replace("/(tabs)")} style={{ paddingVertical: 12, alignItems: "center" }}>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>
                Return to focus
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
