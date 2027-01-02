import React, { useState } from "react";
import { useRouter } from "expo-router";
import {
  Image,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { openPrivacyPolicy } from "@/lib/legal";
import { explain, MIN_PASSWORD } from "@/lib/password-reset";
import { supabase } from "@/lib/supabase";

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

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) return;
    if (isSignUp && password.length < MIN_PASSWORD) {
      setNotice("");
      setError(`Password must be at least ${MIN_PASSWORD} characters.`);
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      let result;
      if (isSignUp) {
        result = await supabase.auth.signUp({ email: email.trim(), password });
      } else {
        result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      }
      if (result.error) setError(explain(result.error));
      else if (!result.data.session) {
        // Supabase wants the address confirmed before the first sign-in
        setNotice(`We've sent a link to ${email.trim()}. Open it to confirm your account, then sign in here.`);
        setIsSignUp(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = !loading && !!email.trim() && !!password.trim();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo / title */}
          <View style={{ alignItems: "center", marginBottom: 48 }}>
            <View style={{
              width: 96, height: 96, borderRadius: 24, backgroundColor: "#F6F6F6",
              marginBottom: 20,
              shadowColor: C.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 12,
            }}>
              <Image source={require("../../assets/icon.png")} style={{ width: 96, height: 96, borderRadius: 24 }} accessibilityIgnoresInvertColors />
            </View>
            <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 36, color: C.fg, marginBottom: 6 }}>
              Zen Monk
            </Text>
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>
              Mindful productivity, every day
            </Text>
          </View>

          {/* Form */}
          <View style={{ gap: 12 }}>
            <TextInput
              style={{
                backgroundColor: C.card, color: C.fg, borderRadius: 18,
                paddingHorizontal: 16, paddingVertical: 16, fontSize: 14,
                borderWidth: 1.5, borderColor: C.border, fontFamily: "HankenGrotesk_400Regular",
              }}
              placeholder="Email"
              placeholderTextColor={C.mutedFg}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
            />
            <TextInput
              style={{
                backgroundColor: C.card, color: C.fg, borderRadius: 18,
                paddingHorizontal: 16, paddingVertical: 16, fontSize: 14,
                borderWidth: 1.5, borderColor: C.border, fontFamily: "HankenGrotesk_400Regular",
              }}
              placeholder={isSignUp ? `Password (at least ${MIN_PASSWORD} characters)` : "Password"}
              placeholderTextColor={C.mutedFg}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={isSignUp ? "new-password" : "current-password"}
            />

            {error ? (
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "#DC2626", textAlign: "center" }}>{error}</Text>
            ) : null}
            {notice ? (
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: C.fg, textAlign: "center", lineHeight: 20 }}>{notice}</Text>
            ) : null}

            <TouchableOpacity
              onPress={handleAuth}
              disabled={!canSubmit}
              style={{
                borderRadius: 18, paddingVertical: 18, alignItems: "center", marginTop: 8,
                backgroundColor: canSubmit ? C.primary : C.muted,
                shadowColor: canSubmit ? C.primary : "transparent",
                shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 14, elevation: canSubmit ? 8 : 0,
              }}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#F5F0E8" />
              ) : (
                <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 16, color: canSubmit ? "#F5F0E8" : C.mutedFg }}>
                  {isSignUp ? "Create Account" : "Sign In"}
                </Text>
              )}
            </TouchableOpacity>

            {isSignUp && (
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, textAlign: "center", lineHeight: 18 }}>
                By creating an account you confirm you&apos;re 13 or older and accept our{" "}
                <Text onPress={openPrivacyPolicy} accessibilityRole="link" style={{ color: C.primary, textDecorationLine: "underline" }}>
                  privacy policy
                </Text>
                .
              </Text>
            )}

            <TouchableOpacity onPress={() => { setIsSignUp((v) => !v); setError(""); setNotice(""); }} style={{ paddingVertical: 12, alignItems: "center" }}>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>
                {isSignUp ? "Already have an account? Sign in" : "No account? Sign up"}
              </Text>
            </TouchableOpacity>

            {!isSignUp && (
              <TouchableOpacity
                onPress={() => router.push("/(auth)/forgot-password")}
                style={{ paddingVertical: 8, alignItems: "center" }}
              >
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, textDecorationLine: "underline" }}>
                  Forgot password?
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
