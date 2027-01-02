import React, { useState, useRef } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Animated, KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { MAX_AGE, MAX_TEXT, MIN_AGE } from "@/lib/profile";
import { storage, STORAGE_KEYS } from "@/lib/storage";

const C = {
  bg: "#F8F6F3", card: "#F5F0E8", muted: "#EAE3DA",
  mutedFg: "#6D6B80", fg: "#171534", primary: "#221B6B",
  accent: "#C59B35", border: "#E3DAD0",
};

const GENDERS = [
  { id: "male", label: "Male" },
  { id: "female", label: "Female" },
  { id: "other", label: "Other" },
  { id: "prefer_not", label: "Prefer not to say" },
];
const FOCUS_GOALS = [1, 2, 3, 4, 5, 6];

function toHHMM(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
function fromHHMM(hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0); return d;
}

const inputStyle = {
  backgroundColor: C.card, color: C.fg, borderRadius: 18,
  paddingHorizontal: 16, paddingVertical: 16, fontSize: 14,
  borderWidth: 1.5, borderColor: C.border,
  fontFamily: "HankenGrotesk_400Regular",
} as const;


export default function OnboardingScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const [step, setStep] = useState(0);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [occupation, setOccupation] = useState("");
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("17:00");
  const [focusGoal, setFocusGoal] = useState(2);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  const TOTAL_STEPS = 4;

  const animateTo = (nextStep: number) => {
    const dir = nextStep > step ? -1 : 1;
    Animated.sequence([
      Animated.timing(slideAnim, { toValue: dir * 30, duration: 150, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start();
    setStep(nextStep);
  };

  const finish = async (skip = false) => {
    const token = session?.access_token;
    if (!token || saving) return;
    const answers = {
      age: age ? parseInt(age, 10) : null,
      gender: gender || null,
      occupation: occupation || null,
      work_start_time: workStart,
      work_end_time: workEnd,
      daily_focus_goal: focusGoal,
    };
    setSaving(true);
    setError("");
    const saved = await apiFetch("/users/me", token, {
      method: "PUT",
      body: JSON.stringify({ ...(skip ? {} : answers), onboarding_complete: true }),
    }).then((r) => r.ok, () => false);
    setSaving(false);
    if (!saved && !skip) {
      setError("Your answers couldn't be saved. Check your connection and try again, or skip for now.");
      return;
    }
    await storage.set(STORAGE_KEYS.ONBOARDING_DONE, true);
    router.replace("/(tabs)");
  };

  const next = () => {
    if (age && parseInt(age, 10) < MIN_AGE) {
      setError(`Zen Monk is for people aged ${MIN_AGE} and over.`);
      return;
    }
    if (age && parseInt(age, 10) > MAX_AGE) {
      setError("Please check your age.");
      return;
    }
    setError("");
    if (step < TOTAL_STEPS - 1) animateTo(step + 1);
    else finish(false);
  };

  const labelStyle = { fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 8 };
  const headingStyle = { fontFamily: "Marcellus_400Regular", fontSize: 30, color: C.fg, marginBottom: 8 };
  const subStyle = { fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg, lineHeight: 22, marginBottom: 32 };

  const steps = [
    // Step 0 — About you
    <Animated.View key="0" style={{ transform: [{ translateX: slideAnim }] }}>
      <Text style={headingStyle}>About you</Text>
      <Text style={subStyle}>Help us personalise your experience.</Text>

      <Text style={labelStyle}>Age</Text>
      <TextInput
        style={{ ...inputStyle, marginBottom: 24 }}
        placeholder="Your age"
        placeholderTextColor={C.mutedFg}
        value={age}
        onChangeText={(v) => setAge(v.replace(/\D/g, ""))}
        keyboardType="number-pad"
        maxLength={3}
      />

      <Text style={labelStyle}>Gender</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {GENDERS.map((g) => (
          <TouchableOpacity
            key={g.id}
            onPress={() => setGender(g.id)}
            style={{
              borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8,
              borderWidth: 1.5,
              borderColor: gender === g.id ? C.primary : C.border,
              backgroundColor: gender === g.id ? C.primary : C.card,
            }}
            activeOpacity={0.7}
          >
            <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 13, color: gender === g.id ? "#F5F0E8" : C.mutedFg }}>
              {g.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>,

    // Step 1 — Occupation
    <Animated.View key="1" style={{ transform: [{ translateX: slideAnim }] }}>
      <Text style={headingStyle}>What do you do?</Text>
      <Text style={subStyle}>A little about how you spend your days.</Text>
      <Text style={labelStyle}>Occupation</Text>
      <TextInput
        style={inputStyle}
        placeholder="e.g. Software Engineer, Student..."
        placeholderTextColor={C.mutedFg}
        value={occupation}
        onChangeText={setOccupation}
        maxLength={MAX_TEXT}
      />
    </Animated.View>,

    // Step 2 — Work hours
    <Animated.View key="2" style={{ transform: [{ translateX: slideAnim }] }}>
      <Text style={headingStyle}>Your work hours</Text>
      <Text style={subStyle}>When does your working day usually start and end?</Text>

      <Text style={labelStyle}>Work Start</Text>
      <TouchableOpacity
        onPress={() => setShowStartPicker((v) => !v)}
        style={{ ...inputStyle, marginBottom: 24 }}
      >
        <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.fg }}>{workStart}</Text>
      </TouchableOpacity>
      {showStartPicker && (
        <DateTimePicker
          value={fromHHMM(workStart)}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(_, d) => { if (Platform.OS !== "ios") setShowStartPicker(false); if (d) setWorkStart(toHHMM(d)); }}
        />
      )}

      <Text style={labelStyle}>Work End</Text>
      <TouchableOpacity
        onPress={() => setShowEndPicker((v) => !v)}
        style={inputStyle}
      >
        <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.fg }}>{workEnd}</Text>
      </TouchableOpacity>
      {showEndPicker && (
        <DateTimePicker
          value={fromHHMM(workEnd)}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(_, d) => { if (Platform.OS !== "ios") setShowEndPicker(false); if (d) setWorkEnd(toHHMM(d)); }}
        />
      )}
    </Animated.View>,

    // Step 3 — Daily focus goal
    <Animated.View key="3" style={{ transform: [{ translateX: slideAnim }] }}>
      <Text style={headingStyle}>Daily focus goal</Text>
      <Text style={subStyle}>How many hours of deep focus do you want each day?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {FOCUS_GOALS.map((h) => (
          <TouchableOpacity
            key={h}
            onPress={() => setFocusGoal(h)}
            style={{
              width: "30%", aspectRatio: 1, borderRadius: 18, alignItems: "center", justifyContent: "center",
              borderWidth: 1.5,
              borderColor: focusGoal === h ? C.primary : C.border,
              backgroundColor: focusGoal === h ? C.primary : C.card,
            }}
            activeOpacity={0.7}
          >
            <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 22, letterSpacing: -0.6, color: focusGoal === h ? "#F5F0E8" : C.fg }}>
              {h}
            </Text>
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: focusGoal === h ? "rgba(245,240,232,0.7)" : C.mutedFg }}>
              hour{h !== 1 ? "s" : ""}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>,
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, padding: 24, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Step dots */}
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 40 }}>
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <View
                key={i}
                style={{ height: 4, borderRadius: 2, flex: 1, backgroundColor: i <= step ? C.primary : C.muted }}
              />
            ))}
          </View>

          <View style={{ flex: 1 }}>{steps[step]}</View>

          {/* Navigation */}
          <View style={{ gap: 12, marginTop: 40 }}>
            {error ? (
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: "#EF4444" }}>{error}</Text>
            ) : null}
            <TouchableOpacity
              onPress={next}
              disabled={saving}
              style={{
                borderRadius: 18, paddingVertical: 18, alignItems: "center",
                backgroundColor: C.primary,
                shadowColor: C.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 14, elevation: 8,
              }}
              activeOpacity={0.85}
            >
              <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "#F5F0E8" }}>
                {step < TOTAL_STEPS - 1 ? "Continue" : saving ? "Saving..." : "Finish Setup"}
              </Text>
            </TouchableOpacity>

            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              {step > 0 ? (
                <TouchableOpacity onPress={() => animateTo(step - 1)} style={{ paddingVertical: 12 }}>
                  <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>← Back</Text>
                </TouchableOpacity>
              ) : <View />}
              <TouchableOpacity onPress={() => finish(true)} disabled={saving} style={{ paddingVertical: 12 }}>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>Skip for now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
