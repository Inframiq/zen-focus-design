import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";

const C = {
  bg: "#F8F6F3", card: "#F5F0E8", muted: "#EAE3DA",
  mutedFg: "#6D6B80", fg: "#171534", primary: "#221B6B",
  accent: "#C59B35", border: "#E3DAD0",
};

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

  const canSubmit = !loading && !!email.trim();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: "center" }}>
          <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 32 }}>
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg }}>← Back</Text>
          </TouchableOpacity>

          <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 32, color: C.fg, marginBottom: 8 }}>
            Reset Password
          </Text>
          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg, lineHeight: 22, marginBottom: 32 }}>
            Enter your email and we'll send you a reset link.
          </Text>

          {sent ? (
            <View style={{
              backgroundColor: C.card, borderRadius: 20, padding: 20,
              borderWidth: 1.5, borderColor: "rgba(22,163,74,0.3)",
            }}>
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 16, color: C.fg, marginBottom: 8 }}>
                Check your email ✓
              </Text>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg, lineHeight: 22 }}>
                A password reset link has been sent to {email}. Follow the link to set a new password.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <TextInput
                style={{
                  backgroundColor: C.card, color: C.fg, borderRadius: 18,
                  paddingHorizontal: 16, paddingVertical: 16, fontSize: 14,
                  borderWidth: 1.5, borderColor: C.border, fontFamily: "DMSans_400Regular",
                }}
                placeholder="Email address"
                placeholderTextColor={C.mutedFg}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {error ? (
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "#DC2626", textAlign: "center" }}>{error}</Text>
              ) : null}
              <TouchableOpacity
                onPress={handleReset}
                disabled={!canSubmit}
                style={{
                  borderRadius: 18, paddingVertical: 18, alignItems: "center", marginTop: 8,
                  backgroundColor: canSubmit ? C.primary : C.muted,
                  shadowColor: canSubmit ? C.primary : "transparent",
                  shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 14, elevation: canSubmit ? 8 : 0,
                }}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#F5F0E8" />
                  : <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: canSubmit ? "#F5F0E8" : C.mutedFg }}>Send Reset Link</Text>
                }
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
