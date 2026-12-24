import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { MIN_PASSWORD, startPasswordReset } from "@/lib/password-reset";

const C = {
  bg: "#F8F6F3", card: "#F5F0E8", muted: "#EAE3DA",
  mutedFg: "#6D6B80", fg: "#171534", primary: "#221B6B",
  border: "#E3DAD0",
};

const inputStyle = {
  backgroundColor: C.card, color: C.fg, borderRadius: 18,
  paddingHorizontal: 16, paddingVertical: 16, fontSize: 14,
  borderWidth: 1.5, borderColor: C.border, fontFamily: "HankenGrotesk_400Regular",
} as const;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [reset, setReset] = useState<ReturnType<typeof startPasswordReset> | null>(null); // set once a code is sent
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const run = async (job: () => Promise<{ error?: string }>) => {
    setLoading(true);
    setError("");
    setNotice("");
    const result = await job().catch(() => ({ error: "Something went wrong. Please try again." }));
    setLoading(false);
    if (result.error) setError(result.error);
    return !result.error;
  };

  const sendCode = async () => {
    const next = startPasswordReset(email);
    if (!(await run(next.sendCode))) return;
    if (reset) setNotice("A new code is on its way. Earlier codes no longer work.");
    setReset(next);
    setCode("");
  };

  // On success the app is signed in, and the root layout leaves this screen
  const finish = () => {
    if (password !== confirm) return setError("Passwords do not match.");
    if (reset) run(() => reset.finish(code, password));
  };

  const canSubmit = !loading && (reset ? !!code.trim() && !!password && !!confirm : !!email.trim());

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 32 }}>
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>← Back</Text>
          </TouchableOpacity>

          <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 32, color: C.fg, marginBottom: 8 }}>
            {reset ? "Set a New Password" : "Reset Password"}
          </Text>
          <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg, lineHeight: 22, marginBottom: 32 }}>
            {reset
              ? `If ${email.trim()} has an account, we've sent it a code. Enter it below with your new password.`
              : "Enter your email and we'll send you a code to set a new password."}
          </Text>

          <View style={{ gap: 12 }}>
            {reset ? (
              <>
                <TextInput
                  style={inputStyle}
                  placeholder="Code from the email"
                  placeholderTextColor={C.mutedFg}
                  value={code}
                  onChangeText={setCode}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  maxLength={12}
                />
                <TextInput
                  style={inputStyle}
                  placeholder={`New password (at least ${MIN_PASSWORD} characters)`}
                  placeholderTextColor={C.mutedFg}
                  value={password}
                  onChangeText={setPassword}
                  textContentType="newPassword"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  secureTextEntry
                />
                <TextInput
                  style={inputStyle}
                  placeholder="Confirm new password"
                  placeholderTextColor={C.mutedFg}
                  value={confirm}
                  onChangeText={setConfirm}
                  textContentType="newPassword"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  secureTextEntry
                />
              </>
            ) : (
              <TextInput
                style={inputStyle}
                placeholder="Email address"
                placeholderTextColor={C.mutedFg}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            )}

            {error || notice ? (
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: error ? "#DC2626" : C.mutedFg, textAlign: "center" }}>
                {error || notice}
              </Text>
            ) : null}

            <TouchableOpacity
              onPress={reset ? finish : sendCode}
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
                ? <ActivityIndicator color={C.primary} />
                : <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: canSubmit ? "#F5F0E8" : C.mutedFg }}>
                    {reset ? "Change Password" : "Send Code"}
                  </Text>}
            </TouchableOpacity>

            {reset && (
              <TouchableOpacity onPress={sendCode} disabled={loading} style={{ alignItems: "center", paddingVertical: 8 }}>
                <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 13, color: C.primary }}>Send a new code</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
