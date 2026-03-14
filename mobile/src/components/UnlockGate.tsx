import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { FocusLock } from "@/hooks/use-focus-lock";

type Step = "prompt" | "typing" | "evaluating" | "approved" | "declined";

const APP_NAMES: Record<string, string> = {
  instagram: "Instagram",
  youtube: "YouTube",
  twitter: "Twitter / X",
  tiktok: "TikTok",
  reddit: "Reddit",
  facebook: "Facebook",
  snapchat: "Snapchat",
  linkedin: "LinkedIn",
};

interface Props {
  lock: FocusLock;
  onClose: () => void;
  onUnlocked: () => void;
  validateUnlock: (reason: string) => Promise<{ approved: boolean; message: string }>;
  unlockEarly: (reason?: string) => Promise<boolean>;
}

export default function UnlockGate({
  lock,
  onClose,
  onUnlocked,
  validateUnlock,
  unlockEarly,
}: Props) {
  const [step, setStep] = useState<Step>("prompt");
  const [reason, setReason] = useState("");
  const [monkMessage, setMonkMessage] = useState("");

  const appsList = lock.locked_apps
    .map((a) => APP_NAMES[a] ?? a)
    .join(", ");

  const handleSubmit = async () => {
    if (!reason.trim()) return;
    setStep("evaluating");
    const result = await validateUnlock(reason.trim());
    setMonkMessage(result.message);
    setStep(result.approved ? "approved" : "declined");
  };

  const handleUnlock = async () => {
    const ok = await unlockEarly(reason);
    if (ok) onUnlocked();
  };

  return (
    <Modal animationType="slide" transparent presentationStyle="overFullScreen">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 bg-black/80 justify-end"
      >
        <View className="bg-[#16172A] rounded-t-3xl px-6 pt-6 pb-10">
          {/* Header */}
          <View className="flex-row items-center justify-between mb-6">
            <Text className="text-white text-xl" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
              Reflect with the Monk
            </Text>
            <TouchableOpacity onPress={onClose} className="p-2">
              <Text className="text-[#6B6B8A] text-base">✕</Text>
            </TouchableOpacity>
          </View>

          {step === "prompt" && (
            <View>
              <Text className="text-[#6B6B8A] text-sm mb-4 leading-6">
                You locked{" "}
                <Text className="text-white">{appsList}</Text> for{" "}
                <Text className="text-white">{lock.duration_minutes} minutes</Text>.
                {"\n\n"}The monk listens. Why do you need to unlock early?
              </Text>
              <TouchableOpacity
                onPress={() => setStep("typing")}
                className="bg-indigo-700 rounded-2xl py-4 items-center"
              >
                <Text className="text-white font-semibold">Share my reason</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === "typing" && (
            <View>
              <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-3">
                Your reason
              </Text>
              <TextInput
                className="bg-[#1E1F35] text-white rounded-2xl px-4 py-4 min-h-[120px] text-sm leading-6"
                placeholder="Be honest — the monk sees through pretense..."
                placeholderTextColor="#6B6B8A"
                multiline
                value={reason}
                onChangeText={setReason}
                autoFocus
                style={{ fontFamily: "DMSans_400Regular", textAlignVertical: "top" }}
              />
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={!reason.trim()}
                className="mt-4 rounded-2xl py-4 items-center"
                style={{
                  backgroundColor: reason.trim() ? "#3B3B8F" : "#2A2B45",
                }}
              >
                <Text className="text-white font-semibold">Ask the monk</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === "evaluating" && (
            <View className="items-center py-8">
              <ActivityIndicator size="large" color="#5B5BD6" />
              <Text className="text-[#6B6B8A] mt-4 text-sm">
                The monk considers your words...
              </Text>
            </View>
          )}

          {step === "approved" && (
            <View>
              <View className="bg-green-900/30 rounded-2xl p-4 mb-4 border border-green-700/30">
                <Text className="text-green-400 text-xs uppercase tracking-widest mb-2">
                  Monk's Response
                </Text>
                <Text className="text-white text-sm leading-6">{monkMessage}</Text>
              </View>
              <TouchableOpacity
                onPress={handleUnlock}
                className="bg-green-700 rounded-2xl py-4 items-center mb-3"
              >
                <Text className="text-white font-semibold">Unlock Apps</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} className="py-3 items-center">
                <Text className="text-[#6B6B8A] text-sm">Keep them locked</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === "declined" && (
            <View>
              <View className="bg-amber-900/30 rounded-2xl p-4 mb-4 border border-amber-700/30">
                <Text className="text-amber-400 text-xs uppercase tracking-widest mb-2">
                  Monk's Response
                </Text>
                <Text className="text-white text-sm leading-6">{monkMessage}</Text>
              </View>
              <TouchableOpacity
                onPress={() => { setStep("typing"); setReason(""); }}
                className="bg-[#1E1F35] rounded-2xl py-4 items-center mb-3 border border-[#2A2B45]"
              >
                <Text className="text-white font-semibold">Try again</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} className="py-3 items-center">
                <Text className="text-[#6B6B8A] text-sm">Return to focus</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
