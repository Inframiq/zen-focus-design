import React, { useState } from "react";
import { useRouter } from "expo-router";
import {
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
import { supabase } from "@/lib/supabase";

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    setError("");
    try {
      let result;
      if (isSignUp) {
        result = await supabase.auth.signUp({ email: email.trim(), password });
      } else {
        result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      }
      if (result.error) setError(result.error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          className="px-6"
        >
          {/* Logo / title */}
          <View className="items-center mb-12">
            <Text
              className="text-white text-4xl mb-2"
              style={{ fontFamily: "DMSerifDisplay_400Regular" }}
            >
              Zen Focus
            </Text>
            <Text className="text-[#6B6B8A] text-sm">
              Mindful productivity, every day
            </Text>
          </View>

          {/* Form */}
          <View className="gap-3">
            <TextInput
              className="bg-[#1E1F35] text-white rounded-2xl px-4 py-4 text-sm"
              placeholder="Email"
              placeholderTextColor="#6B6B8A"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: "DMSans_400Regular" }}
            />
            <TextInput
              className="bg-[#1E1F35] text-white rounded-2xl px-4 py-4 text-sm"
              placeholder="Password"
              placeholderTextColor="#6B6B8A"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              style={{ fontFamily: "DMSans_400Regular" }}
            />

            {error ? (
              <Text className="text-red-400 text-xs text-center">{error}</Text>
            ) : null}

            <TouchableOpacity
              onPress={handleAuth}
              disabled={loading || !email.trim() || !password.trim()}
              className="rounded-2xl py-4 items-center mt-2"
              style={{
                backgroundColor:
                  loading || !email.trim() || !password.trim()
                    ? "#2A2B45"
                    : "#3B3B8F",
              }}
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-white font-semibold">
                  {isSignUp ? "Create Account" : "Sign In"}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setIsSignUp((v) => !v)}
              className="py-3 items-center"
            >
              <Text className="text-[#6B6B8A] text-sm">
                {isSignUp
                  ? "Already have an account? Sign in"
                  : "No account? Sign up"}
              </Text>
            </TouchableOpacity>

            {!isSignUp && (
              <TouchableOpacity
                onPress={() => router.push("/(auth)/forgot-password")}
                className="py-2 items-center"
              >
                <Text className="text-[#6B6B8A] text-xs" style={{ fontFamily: "DMSans_400Regular" }}>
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
