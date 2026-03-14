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
import { useRouter } from "expo-router";
import { useFocusLock } from "@/hooks/use-focus-lock";

type Step = "blocked" | "typing" | "evaluating" | "approved" | "declined";

/**
 * Full-screen route shown when user taps a lock notification.
 * Mirrors the UnlockGate modal but as a full screen for when
 * the app is opened fresh from a notification.
 */
export default function MonkGateScreen() {
  const router = useRouter();
  const { lock, validateUnlock, unlockEarly, fetchLock } = useFocusLock();
  const [step, setStep] = useState<Step>("blocked");
  const [reason, setReason] = useState("");
  const [monkMessage, setMonkMessage] = useState("");

  if (!lock) {
    // No active lock — go home
    router.replace("/(tabs)");
    return null;
  }

  const appsList = lock.locked_apps
    .map((a) => a.charAt(0).toUpperCase() + a.slice(1))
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
    if (ok) {
      await fetchLock();
      router.replace("/(tabs)");
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 justify-center px-6"
      >
        {/* Monk icon */}
        <View className="items-center mb-8">
          <Text style={{ fontSize: 72 }}>🧘</Text>
        </View>

        {step === "blocked" && (
          <View className="items-center">
            <Text
              className="text-white text-2xl text-center mb-3"
              style={{ fontFamily: "DMSerifDisplay_400Regular" }}
            >
              {appsList} {lock.locked_apps.length === 1 ? "is" : "are"} locked
            </Text>
            <Text
              className="text-[#6B6B8A] text-sm text-center leading-7 mb-8"
              style={{ fontFamily: "DMSans_400Regular" }}
            >
              You set this lock with intention. The discomfort is temporary —
              the growth is not.{"\n\n"}
              To unlock early, reflect honestly with the monk.
            </Text>
            <TouchableOpacity
              onPress={() => setStep("typing")}
              className="rounded-2xl py-4 px-10 mb-4"
              style={{ backgroundColor: "#3B3B8F" }}
              activeOpacity={0.8}
            >
              <Text
                className="text-white font-semibold"
                style={{ fontFamily: "DMSans_600SemiBold" }}
              >
                Reflect & Unlock
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.replace("/(tabs)")}
              className="py-3"
              activeOpacity={0.7}
            >
              <Text
                className="text-[#6B6B8A] text-sm"
                style={{ fontFamily: "DMSans_400Regular" }}
              >
                Stay focused — go home
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === "typing" && (
          <View>
            <Text
              className="text-white text-xl mb-2"
              style={{ fontFamily: "DMSerifDisplay_400Regular" }}
            >
              Why do you need to unlock?
            </Text>
            <Text
              className="text-[#6B6B8A] text-xs mb-4 leading-5"
              style={{ fontFamily: "DMSans_400Regular" }}
            >
              Be honest. The monk sees through pretense.
            </Text>
            <TextInput
              className="bg-[#1E1F35] text-white rounded-2xl px-4 py-4 text-sm border border-[#2A2B45] mb-4"
              placeholder="Share your reason..."
              placeholderTextColor="#6B6B8A"
              multiline
              value={reason}
              onChangeText={setReason}
              autoFocus
              style={{
                fontFamily: "DMSans_400Regular",
                minHeight: 120,
                textAlignVertical: "top",
              }}
            />
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={!reason.trim()}
              className="rounded-2xl py-4 items-center"
              style={{ backgroundColor: reason.trim() ? "#3B3B8F" : "#2A2B45" }}
              activeOpacity={0.8}
            >
              <Text
                className="text-white font-semibold"
                style={{ fontFamily: "DMSans_600SemiBold" }}
              >
                Ask the monk
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === "evaluating" && (
          <View className="items-center">
            <ActivityIndicator size="large" color="#5B5BD6" />
            <Text
              className="text-[#6B6B8A] mt-4 text-sm"
              style={{ fontFamily: "DMSans_400Regular" }}
            >
              The monk considers your words...
            </Text>
          </View>
        )}

        {step === "approved" && (
          <View>
            <View className="bg-green-900/30 rounded-2xl p-5 mb-4 border border-green-700/30">
              <Text
                className="text-green-400 text-xs uppercase tracking-widest mb-2"
                style={{ fontFamily: "DMSans_500Medium" }}
              >
                Monk's Response
              </Text>
              <Text
                className="text-white text-sm leading-7"
                style={{ fontFamily: "DMSans_400Regular" }}
              >
                {monkMessage}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleUnlock}
              className="rounded-2xl py-4 items-center mb-3"
              style={{ backgroundColor: "#166534" }}
              activeOpacity={0.8}
            >
              <Text
                className="text-white font-semibold"
                style={{ fontFamily: "DMSans_600SemiBold" }}
              >
                Unlock Apps
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.replace("/(tabs)")}
              className="py-3 items-center"
            >
              <Text
                className="text-[#6B6B8A] text-sm"
                style={{ fontFamily: "DMSans_400Regular" }}
              >
                Keep them locked
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {step === "declined" && (
          <View>
            <View className="bg-amber-900/30 rounded-2xl p-5 mb-4 border border-amber-700/30">
              <Text
                className="text-amber-400 text-xs uppercase tracking-widest mb-2"
                style={{ fontFamily: "DMSans_500Medium" }}
              >
                Monk's Response
              </Text>
              <Text
                className="text-white text-sm leading-7"
                style={{ fontFamily: "DMSans_400Regular" }}
              >
                {monkMessage}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => { setStep("typing"); setReason(""); }}
              className="rounded-2xl py-4 items-center mb-3 border border-[#2A2B45]"
              style={{ backgroundColor: "#1E1F35" }}
              activeOpacity={0.8}
            >
              <Text
                className="text-white font-semibold"
                style={{ fontFamily: "DMSans_600SemiBold" }}
              >
                Try again with a real reason
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.replace("/(tabs)")}
              className="py-3 items-center"
            >
              <Text
                className="text-[#6B6B8A] text-sm"
                style={{ fontFamily: "DMSans_400Regular" }}
              >
                Return to focus
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
