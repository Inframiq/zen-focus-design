import React, { useState, useRef } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Animated, Dimensions, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { storage, STORAGE_KEYS } from "@/lib/storage";

const { width: SCREEN_W } = Dimensions.get("window");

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

export default function OnboardingScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const [step, setStep] = useState(0);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const [saving, setSaving] = useState(false);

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
    await storage.set(STORAGE_KEYS.ONBOARDING_DONE, true);
    if (!skip && session?.access_token) {
      setSaving(true);
      await apiFetch("/users/me", session.access_token, {
        method: "PUT",
        body: JSON.stringify({
          age: age ? parseInt(age) : null,
          gender: gender || null,
          occupation: occupation || null,
          work_start_time: workStart,
          work_end_time: workEnd,
          daily_focus_goal: focusGoal,
          onboarding_complete: true,
        }),
      }).catch(() => {});
      setSaving(false);
    }
    router.replace("/(tabs)");
  };

  const steps = [
    // Step 0 — About you
    <Animated.View key="0" style={{ transform: [{ translateX: slideAnim }] }}>
      <Text className="text-white text-3xl mb-2" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
        About you
      </Text>
      <Text className="text-[#6B6B8A] text-sm mb-8 leading-6" style={{ fontFamily: "DMSans_400Regular" }}>
        Help us personalise your experience.
      </Text>

      <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>Age</Text>
      <TextInput
        className="bg-[#1E1F35] text-white rounded-2xl px-4 py-4 text-sm mb-6"
        placeholder="Your age"
        placeholderTextColor="#6B6B8A"
        value={age}
        onChangeText={setAge}
        keyboardType="number-pad"
        maxLength={3}
        style={{ fontFamily: "DMSans_400Regular" }}
      />

      <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-3" style={{ fontFamily: "DMSans_500Medium" }}>Gender</Text>
      <View className="flex-row flex-wrap gap-2">
        {GENDERS.map((g) => (
          <TouchableOpacity
            key={g.id}
            onPress={() => setGender(g.id)}
            className="rounded-full px-4 py-2 border"
            style={{ borderColor: gender === g.id ? "#5B5BD6" : "#2A2B45", backgroundColor: gender === g.id ? "#3B3B8F" : "#1E1F35" }}
            activeOpacity={0.7}
          >
            <Text style={{ color: gender === g.id ? "white" : "#6B6B8A", fontSize: 13, fontFamily: "DMSans_500Medium" }}>
              {g.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>,

    // Step 1 — Occupation
    <Animated.View key="1" style={{ transform: [{ translateX: slideAnim }] }}>
      <Text className="text-white text-3xl mb-2" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
        What do you do?
      </Text>
      <Text className="text-[#6B6B8A] text-sm mb-8 leading-6" style={{ fontFamily: "DMSans_400Regular" }}>
        Your AI coach tailors its guidance to your work context.
      </Text>
      <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>Occupation</Text>
      <TextInput
        className="bg-[#1E1F35] text-white rounded-2xl px-4 py-4 text-sm"
        placeholder="e.g. Software Engineer, Student..."
        placeholderTextColor="#6B6B8A"
        value={occupation}
        onChangeText={setOccupation}
        style={{ fontFamily: "DMSans_400Regular" }}
      />
    </Animated.View>,

    // Step 2 — Work hours
    <Animated.View key="2" style={{ transform: [{ translateX: slideAnim }] }}>
      <Text className="text-white text-3xl mb-2" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
        Your work hours
      </Text>
      <Text className="text-[#6B6B8A] text-sm mb-8 leading-6" style={{ fontFamily: "DMSans_400Regular" }}>
        We'll schedule focus nudges during your productive hours.
      </Text>

      <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>Work Start</Text>
      <TouchableOpacity
        onPress={() => setShowStartPicker(true)}
        className="bg-[#1E1F35] rounded-2xl px-4 py-4 mb-6 border border-[#2A2B45]"
      >
        <Text className="text-white text-sm" style={{ fontFamily: "DMSans_400Regular" }}>{workStart}</Text>
      </TouchableOpacity>
      {showStartPicker && (
        <DateTimePicker
          value={fromHHMM(workStart)}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(_, d) => { setShowStartPicker(false); if (d) setWorkStart(toHHMM(d)); }}
        />
      )}

      <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>Work End</Text>
      <TouchableOpacity
        onPress={() => setShowEndPicker(true)}
        className="bg-[#1E1F35] rounded-2xl px-4 py-4 border border-[#2A2B45]"
      >
        <Text className="text-white text-sm" style={{ fontFamily: "DMSans_400Regular" }}>{workEnd}</Text>
      </TouchableOpacity>
      {showEndPicker && (
        <DateTimePicker
          value={fromHHMM(workEnd)}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(_, d) => { setShowEndPicker(false); if (d) setWorkEnd(toHHMM(d)); }}
        />
      )}
    </Animated.View>,

    // Step 3 — Daily focus goal
    <Animated.View key="3" style={{ transform: [{ translateX: slideAnim }] }}>
      <Text className="text-white text-3xl mb-2" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
        Daily focus goal
      </Text>
      <Text className="text-[#6B6B8A] text-sm mb-8 leading-6" style={{ fontFamily: "DMSans_400Regular" }}>
        How many hours of deep focus do you want each day?
      </Text>
      <View className="flex-row flex-wrap gap-3">
        {FOCUS_GOALS.map((h) => (
          <TouchableOpacity
            key={h}
            onPress={() => setFocusGoal(h)}
            className="rounded-2xl items-center justify-center border"
            style={{
              width: "30%", aspectRatio: 1,
              borderColor: focusGoal === h ? "#5B5BD6" : "#2A2B45",
              backgroundColor: focusGoal === h ? "#3B3B8F" : "#1E1F35",
            }}
            activeOpacity={0.7}
          >
            <Text style={{ color: focusGoal === h ? "white" : "#6B6B8A", fontSize: 22, fontFamily: "DMSerifDisplay_400Regular" }}>
              {h}
            </Text>
            <Text style={{ color: focusGoal === h ? "#B8B8F0" : "#6B6B8A", fontSize: 10, fontFamily: "DMSans_400Regular" }}>
              hour{h !== 1 ? "s" : ""}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>,
  ];

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, padding: 24, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Step dots */}
        <View className="flex-row gap-2 mb-10">
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
              key={i}
              className="h-1 rounded-full flex-1"
              style={{ backgroundColor: i <= step ? "#5B5BD6" : "#2A2B45" }}
            />
          ))}
        </View>

        <View className="flex-1">{steps[step]}</View>

        {/* Navigation */}
        <View className="gap-3 mt-10">
          <TouchableOpacity
            onPress={() => { if (step < TOTAL_STEPS - 1) animateTo(step + 1); else finish(false); }}
            disabled={saving}
            className="rounded-2xl py-4 items-center"
            style={{ backgroundColor: "#3B3B8F" }}
            activeOpacity={0.8}
          >
            <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
              {step < TOTAL_STEPS - 1 ? "Continue" : saving ? "Saving..." : "Finish Setup"}
            </Text>
          </TouchableOpacity>

          <View className="flex-row justify-between">
            {step > 0 ? (
              <TouchableOpacity onPress={() => animateTo(step - 1)} className="py-3">
                <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_400Regular" }}>← Back</Text>
              </TouchableOpacity>
            ) : <View />}
            <TouchableOpacity onPress={() => finish(true)} className="py-3">
              <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_400Regular" }}>Skip for now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
