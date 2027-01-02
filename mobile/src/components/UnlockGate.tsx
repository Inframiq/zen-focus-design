import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import ReportReply from "@/components/ReportReply";
import { appName } from "@/lib/app-names";
import { MAX_REASON, type FocusLock, type UnlockAnswer } from "@/lib/lock-status";

const C = {
  bg: "#F8F6F3", card: "#F5F0E8", muted: "#EAE3DA",
  mutedFg: "#6D6B80", fg: "#171534", primary: "#221B6B",
  accent: "#C59B35", border: "#E3DAD0",
};

type Step = "prompt" | "typing" | "evaluating" | "approved" | "declined";

interface Props {
  lock: FocusLock;
  onClose: () => void;
  onUnlocked: () => void;
  validateUnlock: (reason: string) => Promise<UnlockAnswer>;
  unlockEarly: (reason?: string) => Promise<boolean>;
}

export default function UnlockGate({ lock, onClose, onUnlocked, validateUnlock, unlockEarly }: Props) {
  const [step, setStep] = useState<Step>("prompt");
  const [reason, setReason] = useState("");
  const [monkMessage, setMonkMessage] = useState("");
  const [fromMonk, setFromMonk] = useState(true);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockFailed, setUnlockFailed] = useState(false);

  // Left on, KeyboardAvoidingView keeps the sheet off the bottom after the keyboard closes
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const appsList = lock.locked_apps.map((a) => appName(a)).join(", ");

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
    if (ok) onUnlocked();
  };

  return (
    <Modal animationType="slide" transparent presentationStyle="overFullScreen" onRequestClose={onClose}>
      <KeyboardAvoidingView
        enabled={keyboardOpen}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, backgroundColor: "rgba(23,21,52,0.5)", justifyContent: "flex-end" }}
      >
        <View style={{
          backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28,
          paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40,
          shadowColor: C.fg, shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 24,
        }}>
          {/* Handle */}
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.muted, alignSelf: "center", marginBottom: 20 }} />

          {/* Header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
            <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 22, color: C.fg }}>
              Reflect with the Monk
            </Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ padding: 8, marginRight: -8 }}>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 16, color: C.mutedFg }}>✕</Text>
            </TouchableOpacity>
          </View>

          {step === "prompt" && (
            <View>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg, lineHeight: 22, marginBottom: 20 }}>
                You locked{" "}
                <Text style={{ color: C.fg, fontFamily: "HankenGrotesk_600SemiBold" }}>{appsList}</Text> for{" "}
                <Text style={{ color: C.fg, fontFamily: "HankenGrotesk_600SemiBold" }}>{lock.duration_minutes} minutes</Text>.
                {"\n\n"}The monk listens. Why do you need to unlock early?
              </Text>
              <TouchableOpacity
                onPress={() => setStep("typing")}
                style={{
                  borderRadius: 18, paddingVertical: 18, alignItems: "center",
                  backgroundColor: C.primary,
                  shadowColor: C.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
                }}
                activeOpacity={0.85}
              >
                <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "#F5F0E8" }}>Share my reason</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === "typing" && (
            <View>
              <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 12 }}>
                Your reason
              </Text>
              <TextInput
                style={{
                  backgroundColor: C.bg, color: C.fg, borderRadius: 18,
                  paddingHorizontal: 16, paddingVertical: 14, minHeight: 120, fontSize: 14,
                  borderWidth: 1.5, borderColor: C.border,
                  fontFamily: "HankenGrotesk_400Regular", textAlignVertical: "top",
                  marginBottom: 16,
                }}
                placeholder="Be honest — the monk sees through pretense..."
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
            <View style={{ alignItems: "center", paddingVertical: 32 }}>
              <ActivityIndicator size="large" color={C.primary} />
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg, marginTop: 16 }}>
                The monk considers your words...
              </Text>
            </View>
          )}

          {step === "approved" && (
            <View>
              <View style={{
                backgroundColor: "rgba(22,163,74,0.08)", borderRadius: 18, padding: 16, marginBottom: 16,
                borderWidth: 1.5, borderColor: "rgba(22,163,74,0.3)",
              }}>
                <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "#16A34A", marginBottom: 8 }}>
                  Monk's response
                </Text>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.fg, lineHeight: 22 }}>{monkMessage}</Text>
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
                <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "white" }}>Unlock Apps</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={{ paddingVertical: 12, alignItems: "center" }}>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>Keep them locked</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === "declined" && (
            <View>
              <View style={{
                backgroundColor: "rgba(197,155,53,0.08)", borderRadius: 18, padding: 16, marginBottom: 16,
                borderWidth: 1.5, borderColor: "rgba(197,155,53,0.35)",
              }}>
                <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.accent, marginBottom: 8 }}>
                  {fromMonk ? "Monk's response" : "Couldn't ask the monk"}
                </Text>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.fg, lineHeight: 22 }}>{monkMessage}</Text>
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
                <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "#F5F0E8" }}>Try again</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={{ paddingVertical: 12, alignItems: "center" }}>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>Return to focus</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
