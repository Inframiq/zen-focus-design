import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async () => {
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim());
    setLoading(false);
    if (err) { setError(err.message); return; }
    setSent(true);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
        <View className="flex-1 px-6 justify-center">

          <TouchableOpacity onPress={() => router.back()} className="mb-8">
            <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_400Regular" }}>
              ← Back
            </Text>
          </TouchableOpacity>

          <Text className="text-white text-3xl mb-2" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
            Reset Password
          </Text>
          <Text className="text-[#6B6B8A] text-sm mb-8 leading-6" style={{ fontFamily: "DMSans_400Regular" }}>
            Enter your email and we'll send you a reset link.
          </Text>

          {sent ? (
            <View className="bg-[#1E1F35] rounded-2xl p-5 border border-[#2A2B45]">
              <Text className="text-white text-base mb-2" style={{ fontFamily: "DMSans_600SemiBold" }}>
                Check your email ✓
              </Text>
              <Text className="text-[#6B6B8A] text-sm leading-6" style={{ fontFamily: "DMSans_400Regular" }}>
                A password reset link has been sent to {email}. Follow the link to set a new password.
              </Text>
            </View>
          ) : (
            <View className="gap-3">
              <TextInput
                className="bg-[#1E1F35] text-white rounded-2xl px-4 py-4 text-sm"
                placeholder="Email address"
                placeholderTextColor="#6B6B8A"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={{ fontFamily: "DMSans_400Regular" }}
              />
              {error ? (
                <Text className="text-red-400 text-xs text-center">{error}</Text>
              ) : null}
              <TouchableOpacity
                onPress={handleReset}
                disabled={loading || !email.trim()}
                className="rounded-2xl py-4 items-center mt-2"
                style={{ backgroundColor: loading || !email.trim() ? "#2A2B45" : "#3B3B8F" }}
                activeOpacity={0.8}
              >
                {loading
                  ? <ActivityIndicator color="white" />
                  : <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>Send Reset Link</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
