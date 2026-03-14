import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";

const PROMPTS = [
  "What am I grateful for today?",
  "What challenged me and what did I learn?",
  "Where did I spend my attention today?",
  "What would make tomorrow better?",
];

export default function ReflectionScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const [responses, setResponses] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const handleSave = async () => {
    if (!session?.access_token) return;
    setSaving(true);
    try {
      await apiFetch("/reflection", session.access_token, {
        method: "POST",
        body: JSON.stringify({
          date: new Date().toISOString().split("T")[0],
          entries: PROMPTS.map((p, i) => ({
            prompt: p,
            response: responses[i] ?? "",
          })),
        }),
      });
      setDone(true);
    } catch {}
    setSaving(false);
  };

  if (done) {
    return (
      <SafeAreaView className="flex-1 bg-[#0F0F1A] items-center justify-center px-6">
        <Text className="text-5xl mb-6">✦</Text>
        <Text
          className="text-white text-2xl text-center mb-3"
          style={{ fontFamily: "DMSerifDisplay_400Regular" }}
        >
          Reflection saved
        </Text>
        <Text
          className="text-[#6B6B8A] text-sm text-center leading-7 mb-8"
          style={{ fontFamily: "DMSans_400Regular" }}
        >
          The monk acknowledges your honesty. Rest well.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="rounded-2xl py-4 px-10"
          style={{ backgroundColor: "#3B3B8F" }}
          activeOpacity={0.8}
        >
          <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
            Return home
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const hasAnyResponse = Object.values(responses).some((r) => r.trim().length > 0);

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View className="flex-row items-center gap-3 px-5 pt-4 pb-6">
            <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2">
              <Text className="text-[#6B6B8A] text-lg">←</Text>
            </TouchableOpacity>
            <View>
              <Text
                className="text-[#6B6B8A] text-[10px] uppercase tracking-widest"
                style={{ fontFamily: "DMSans_500Medium" }}
              >
                Daily Practice
              </Text>
              <Text
                className="text-white text-2xl"
                style={{ fontFamily: "DMSerifDisplay_400Regular" }}
              >
                Reflection
              </Text>
            </View>
          </View>

          {/* Prompts */}
          <View className="px-5 gap-5">
            {PROMPTS.map((prompt, i) => (
              <View key={i} className="gap-2">
                <Text
                  className="text-white text-sm leading-6"
                  style={{ fontFamily: "DMSerifDisplay_400Regular" }}
                >
                  {prompt}
                </Text>
                <TextInput
                  className="bg-[#1E1F35] text-white rounded-2xl px-4 py-4 text-sm border border-[#2A2B45]"
                  placeholder="Write freely..."
                  placeholderTextColor="#6B6B8A"
                  multiline
                  value={responses[i] ?? ""}
                  onChangeText={(t) => setResponses((prev) => ({ ...prev, [i]: t }))}
                  style={{
                    fontFamily: "DMSans_400Regular",
                    minHeight: 90,
                    textAlignVertical: "top",
                  }}
                />
              </View>
            ))}
          </View>

          {/* Save */}
          <View className="px-5 mt-8">
            <TouchableOpacity
              onPress={handleSave}
              disabled={!hasAnyResponse || saving}
              className="rounded-2xl py-4 items-center"
              style={{
                backgroundColor: hasAnyResponse && !saving ? "#3B3B8F" : "#2A2B45",
              }}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text
                  className="text-white font-semibold"
                  style={{ fontFamily: "DMSans_600SemiBold" }}
                >
                  Save Reflection
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
