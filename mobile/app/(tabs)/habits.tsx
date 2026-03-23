import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  Modal, Platform, Alert, AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Calendar from "expo-calendar";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import {
  type Habit, type HabitsState, type HabitStatus, type CalendarSync,
  loadHabits, saveHabits, computeStatus, shiftTime,
  scheduleHabitNudge, cancelHabitNudge, todayStr, nowHHMM,
} from "@/lib/habits-storage";

const EMOJIS = ["📚","🏋️","🧘","✍️","🎯","💧","🌅","🎵","🏃","🍎","🛌","🧠","🎨","💊","🌿","🔥","⚡","🎯"];
const NUDGE_OPTIONS: (10 | 15)[] = [10, 15];

function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2,"0")} ${h >= 12 ? "PM" : "AM"}`;
}

// ─── Calendar helpers ─────────────────────────────────────────────────────────

async function getOrCreateCalendar(): Promise<string | null> {
  try {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    if (status !== "granted") return null;
    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    const writable = calendars.find((c) => c.allowsModifications && c.type !== "birthday");
    if (writable) return writable.id;
    // Create a new calendar
    const defaultCal = await Calendar.getDefaultCalendarAsync();
    const id = await Calendar.createCalendarAsync({
      title: "Zen Focus",
      color: "#5B5BD6",
      entityType: Calendar.EntityTypes.EVENT,
      sourceId: defaultCal?.source?.id,
      source: defaultCal?.source ?? { isLocalAccount: true, name: "Zen Focus", type: "local" } as any,
      name: "ZenFocus",
      ownerAccount: "personal",
      accessLevel: Calendar.CalendarAccessLevel.OWNER,
    });
    return id;
  } catch { return null; }
}

async function addToCalendar(habit: Habit): Promise<string | undefined> {
  const calId = await getOrCreateCalendar();
  if (!calId) return undefined;
  try {
    const [h, m] = habit.scheduledTime.split(":").map(Number);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
    const end = new Date(start.getTime() + habit.duration * 60000);
    const id = await Calendar.createEventAsync(calId, {
      title: `${habit.emoji} ${habit.name}`,
      notes: `Zen Focus habit – ${habit.duration} min daily session`,
      startDate: start,
      endDate: end,
      recurrenceRule: { frequency: Calendar.Frequency.DAILY },
      alarms: [{ relativeOffset: -habit.nudgeBefore }],
    });
    return id;
  } catch { return undefined; }
}

async function removeFromCalendar(eventId: string): Promise<void> {
  try {
    await Calendar.deleteEventAsync(eventId, { futureEvents: true });
  } catch {}
}

async function updateInCalendar(eventId: string, habit: Habit): Promise<void> {
  try {
    const [h, m] = habit.scheduledTime.split(":").map(Number);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
    const end = new Date(start.getTime() + habit.duration * 60000);
    await Calendar.updateEventAsync(eventId, {
      title: `${habit.emoji} ${habit.name}`,
      notes: `Zen Focus habit – ${habit.duration} min daily session`,
      startDate: start,
      endDate: end,
      recurrenceRule: { frequency: Calendar.Frequency.DAILY },
      alarms: [{ relativeOffset: -habit.nudgeBefore }],
    }, { futureEvents: true });
  } catch {}
}

// ─── Form sheet ───────────────────────────────────────────────────────────────

interface FormState {
  name: string;
  emoji: string;
  scheduledTime: string;
  nudgeBefore: 10 | 15;
  duration: number;
  calendarSync: CalendarSync;
}

interface HabitFormProps {
  initial?: Habit;
  onSave: (f: FormState) => void;
  onCancel: () => void;
}

function HabitForm({ initial, onSave, onCancel }: HabitFormProps) {
  const [form, setForm] = useState<FormState>({
    name: initial?.name ?? "",
    emoji: initial?.emoji ?? "📚",
    scheduledTime: initial?.scheduledTime ?? "08:00",
    nudgeBefore: initial?.nudgeBefore ?? 10,
    duration: initial?.duration ?? 20,
    calendarSync: initial?.calendarSync ?? "none",
  });
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.name.trim().length > 0;

  const timeDate = (() => {
    const [h, m] = form.scheduledTime.split(":").map(Number);
    const d = new Date(); d.setHours(h, m, 0, 0); return d;
  })();

  return (
    <View className="flex-1 bg-[#0F0F1A]">
      <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{ paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View className="flex-row items-center justify-between pt-4 pb-6">
            <Text className="text-white text-2xl" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
              {initial ? "Edit Habit" : "New Habit"}
            </Text>
            <TouchableOpacity onPress={onCancel}>
              <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_400Regular" }}>Cancel</Text>
            </TouchableOpacity>
          </View>

          {/* Emoji + Name */}
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>Habit</Text>
          <View className="flex-row gap-3 items-center mb-6">
            <TouchableOpacity
              onPress={() => setShowEmojiPicker((v) => !v)}
              className="bg-[#1E1F35] rounded-2xl border border-[#2A2B45] items-center justify-center"
              style={{ width: 56, height: 56 }}
            >
              <Text style={{ fontSize: 24 }}>{form.emoji}</Text>
            </TouchableOpacity>
            <TextInput
              className="flex-1 bg-[#1E1F35] text-white rounded-2xl px-4 text-sm border border-[#2A2B45]"
              style={{ height: 56, fontFamily: "DMSans_400Regular" }}
              placeholder="e.g. Morning run"
              placeholderTextColor="#6B6B8A"
              value={form.name}
              onChangeText={(v) => set("name", v)}
              maxLength={32}
            />
          </View>

          {/* Emoji picker */}
          {showEmojiPicker && (
            <View className="bg-[#1E1F35] rounded-2xl p-3 flex-row flex-wrap gap-2 mb-6 border border-[#2A2B45]">
              {EMOJIS.map((e) => (
                <TouchableOpacity
                  key={e}
                  onPress={() => { set("emoji", e); setShowEmojiPicker(false); }}
                  className="rounded-xl items-center justify-center"
                  style={{ width: 40, height: 40, backgroundColor: form.emoji === e ? "#3B3B8F" : "transparent" }}
                >
                  <Text style={{ fontSize: 20 }}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Scheduled time */}
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>Scheduled Time</Text>
          <TouchableOpacity
            onPress={() => setShowTimePicker(true)}
            className="bg-[#1E1F35] rounded-2xl px-4 py-4 mb-6 border border-[#2A2B45]"
          >
            <Text className="text-white text-sm" style={{ fontFamily: "DMSans_400Regular" }}>
              {formatTime(form.scheduledTime)}
            </Text>
          </TouchableOpacity>
          {showTimePicker && (
            <DateTimePicker
              value={timeDate}
              mode="time"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={(_, d) => {
                setShowTimePicker(false);
                if (d) {
                  const hh = String(d.getHours()).padStart(2, "0");
                  const mm = String(d.getMinutes()).padStart(2, "0");
                  set("scheduledTime", `${hh}:${mm}`);
                }
              }}
            />
          )}

          {/* Nudge before */}
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>Remind Me Before</Text>
          <View className="flex-row gap-3 mb-6">
            {NUDGE_OPTIONS.map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => set("nudgeBefore", n)}
                className="flex-1 rounded-2xl py-3 items-center border"
                style={{
                  borderColor: form.nudgeBefore === n ? "#5B5BD6" : "#2A2B45",
                  backgroundColor: form.nudgeBefore === n ? "#3B3B8F" : "#1E1F35",
                }}
                activeOpacity={0.7}
              >
                <Text style={{ color: form.nudgeBefore === n ? "white" : "#6B6B8A", fontFamily: "DMSans_500Medium", fontSize: 14 }}>
                  {n} min
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Duration */}
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest" style={{ fontFamily: "DMSans_500Medium" }}>Duration</Text>
            <Text className="text-[#5B5BD6] text-sm font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>{form.duration} min</Text>
          </View>
          <View className="flex-row flex-wrap gap-2 mb-6">
            {[5, 10, 15, 20, 30, 45, 60, 90, 120].map((d) => (
              <TouchableOpacity
                key={d}
                onPress={() => set("duration", d)}
                className="rounded-2xl px-3 py-2 border"
                style={{
                  borderColor: form.duration === d ? "#5B5BD6" : "#2A2B45",
                  backgroundColor: form.duration === d ? "#3B3B8F" : "#1E1F35",
                }}
                activeOpacity={0.7}
              >
                <Text style={{ color: form.duration === d ? "white" : "#6B6B8A", fontSize: 12, fontFamily: "DMSans_500Medium" }}>
                  {d} min
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Calendar sync */}
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>📅 Sync to Calendar</Text>
          <View className="flex-row gap-2 mb-2">
            {(["none", "apple", "google"] as CalendarSync[]).map((opt) => {
              const label = opt === "none" ? "None" : opt === "apple" ? "🍎 Apple" : "🗓 Google";
              const active = form.calendarSync === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  onPress={() => set("calendarSync", opt)}
                  className="flex-1 rounded-2xl py-3 items-center border"
                  style={{
                    borderColor: active ? "#5B5BD6" : "#2A2B45",
                    backgroundColor: active ? "#3B3B8F" : "#1E1F35",
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ color: active ? "white" : "#6B6B8A", fontSize: 12, fontFamily: "DMSans_500Medium" }}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {form.calendarSync !== "none" && (
            <Text className="text-[#6B6B8A] text-xs mb-6 leading-5" style={{ fontFamily: "DMSans_400Regular" }}>
              {form.calendarSync === "apple"
                ? "Creates a recurring daily event in your Apple Calendar."
                : "Creates a recurring daily event in your Google Calendar (requires Google account on device)."}
            </Text>
          )}
        </ScrollView>

        {/* Save button */}
        <View className="px-5 pb-6">
          <TouchableOpacity
            onPress={() => valid && onSave(form)}
            disabled={!valid}
            className="rounded-2xl py-4 items-center"
            style={{ backgroundColor: valid ? "#3B3B8F" : "#2A2B45" }}
            activeOpacity={0.8}
          >
            <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
              {initial ? "Save Changes" : "Add Habit"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

// ─── Completion popup ─────────────────────────────────────────────────────────

interface CompletionPopupProps {
  habit: Habit;
  onAnswer: (done: boolean) => void;
}

function CompletionPopup({ habit, onAnswer }: CompletionPopupProps) {
  return (
    <Modal transparent animationType="fade">
      <View className="flex-1 items-center justify-center px-6" style={{ backgroundColor: "rgba(0,0,0,0.7)" }}>
        <View className="w-full rounded-3xl bg-[#1E1F35] border border-[#2A2B45] overflow-hidden">
          <View className="h-1 w-full" style={{ backgroundColor: "#5B5BD6" }} />
          <View className="p-7 items-center">
            <View className="w-16 h-16 rounded-2xl bg-[#2A2B45] items-center justify-center mb-4">
              <Text style={{ fontSize: 32 }}>{habit.emoji}</Text>
            </View>
            <Text className="text-white text-xl mb-1 text-center" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
              {habit.name}
            </Text>
            <Text className="text-[#6B6B8A] text-sm text-center mb-6 leading-6" style={{ fontFamily: "DMSans_400Regular" }}>
              Your {habit.duration}-min session just ended.{"\n"}Did you complete it?
            </Text>
            <TouchableOpacity
              onPress={() => onAnswer(true)}
              className="w-full rounded-2xl py-4 items-center mb-3"
              style={{ backgroundColor: "#3B3B8F" }}
              activeOpacity={0.8}
            >
              <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                Yes, I completed it ✓
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onAnswer(false)}
              className="w-full rounded-2xl py-4 items-center bg-[#2A2B45]"
              activeOpacity={0.7}
            >
              <Text className="text-[#6B6B8A] font-medium" style={{ fontFamily: "DMSans_500Medium" }}>
                Not this time
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Status meta ──────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<HabitStatus, string> = {
  pending: "#6B6B8A",
  active: "#5B5BD6",
  asking: "#F59E0B",
  done: "#5B5BD6",
  missed: "#6B6B8A",
};
const STATUS_LABELS: Record<HabitStatus, string> = {
  pending: "Upcoming",
  active: "In progress",
  asking: "Check in",
  done: "Done ✓",
  missed: "Missed",
};

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function HabitsScreen() {
  const { session } = useAuth();
  const [habitsState, setHabitsState] = useState<HabitsState>({ habits: [], lastResetDate: todayStr() });
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Habit | null>(null);
  const [popupHabitId, setPopupHabitId] = useState<string | null>(null);
  const appState = useRef(AppState.currentState);

  const { habits } = habitsState;
  const completedCount = habits.filter((h) => h.status === "done").length;

  const refreshStatuses = useCallback((state: HabitsState) => {
    const updated = state.habits.map((h) => ({
      ...h,
      status: computeStatus(h),
    }));
    const changed = updated.some((h, i) => h.status !== state.habits[i].status);
    if (!changed) return state;
    const next = { ...state, habits: updated };
    saveHabits(next);
    return next;
  }, []);

  // Load on mount
  useEffect(() => {
    loadHabits().then((s) => setHabitsState(refreshStatuses(s)));
  }, []);

  // Refresh on AppState active (foreground)
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (appState.current.match(/inactive|background/) && nextState === "active") {
        setHabitsState((s) => refreshStatuses(s));
      }
      appState.current = nextState;
    });
    return () => sub.remove();
  }, [refreshStatuses]);

  // 30s ticker for live status updates
  useEffect(() => {
    const id = setInterval(() => setHabitsState((s) => refreshStatuses(s)), 30000);
    return () => clearInterval(id);
  }, [refreshStatuses]);

  const persist = (next: HabitsState) => {
    setHabitsState(next);
    saveHabits(next);
  };

  const addHabit = async (form: ReturnType<typeof Object.assign> & FormState) => {
    const h: Habit = {
      id: Math.random().toString(36).slice(2),
      name: form.name.trim(),
      emoji: form.emoji,
      scheduledTime: form.scheduledTime,
      nudgeBefore: form.nudgeBefore,
      duration: form.duration,
      status: "pending",
      nudgeSent: false,
      answeredViaPopup: false,
      manualChangeUsed: false,
      calendarSync: form.calendarSync !== "none" ? form.calendarSync : undefined,
    };

    // Schedule nudge notification
    const notifId = await scheduleHabitNudge(h);
    if (notifId) h.notificationId = notifId;

    // Calendar sync
    if (form.calendarSync !== "none") {
      const eventId = await addToCalendar(h);
      if (eventId) h.calendarEventId = eventId;
    }

    const next: HabitsState = { ...habitsState, habits: [...habits, h].slice(0, 4) };
    persist(next);
    setShowForm(false);
  };

  const updateHabit = async (form: FormState) => {
    if (!editTarget) return;
    const updated: Habit = {
      ...editTarget,
      name: form.name.trim(),
      emoji: form.emoji,
      scheduledTime: form.scheduledTime,
      nudgeBefore: form.nudgeBefore,
      duration: form.duration,
      calendarSync: form.calendarSync !== "none" ? form.calendarSync : undefined,
    };

    // Re-schedule nudge
    await cancelHabitNudge(editTarget.notificationId);
    const notifId = await scheduleHabitNudge(updated);
    if (notifId) updated.notificationId = notifId;

    // Calendar sync update
    if (updated.calendarEventId) {
      await updateInCalendar(updated.calendarEventId, updated);
    } else if (form.calendarSync !== "none") {
      const eventId = await addToCalendar(updated);
      if (eventId) updated.calendarEventId = eventId;
    }

    const next: HabitsState = {
      ...habitsState,
      habits: habits.map((h) => h.id === editTarget.id ? updated : h),
    };
    persist(next);
    setEditTarget(null);
  };

  const deleteHabit = async (id: string) => {
    const habit = habits.find((h) => h.id === id);
    if (habit) {
      await cancelHabitNudge(habit.notificationId);
      if (habit.calendarEventId) await removeFromCalendar(habit.calendarEventId);
    }
    const next: HabitsState = { ...habitsState, habits: habits.filter((h) => h.id !== id) };
    persist(next);
  };

  const answerPopup = async (habitId: string, done: boolean) => {
    setPopupHabitId(null);
    const next: HabitsState = {
      ...habitsState,
      habits: habits.map((h) =>
        h.id === habitId
          ? { ...h, status: done ? "done" : "missed", answeredViaPopup: true }
          : h
      ),
    };
    persist(next);

    if (done && session?.access_token) {
      apiFetch(`/habits/${habitId}/complete`, session.access_token, { method: "POST" }).catch(() => {});
    }
  };

  const manualOverride = (id: string, status: "done" | "missed") => {
    const next: HabitsState = {
      ...habitsState,
      habits: habits.map((h) => h.id === id ? { ...h, status, manualChangeUsed: true } : h),
    };
    persist(next);
  };

  const confirmDelete = (id: string) => {
    Alert.alert("Delete Habit", "This will remove the habit and cancel its calendar event.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteHabit(id) },
    ]);
  };

  const popupHabit = habits.find((h) => h.id === popupHabitId);

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]" edges={["top"]}>

      {/* Completion popup */}
      {popupHabit && <CompletionPopup habit={popupHabit} onAnswer={(done) => answerPopup(popupHabit.id, done)} />}

      {/* Form modal */}
      <Modal visible={showForm || !!editTarget} animationType="slide">
        <HabitForm
          initial={editTarget ?? undefined}
          onSave={editTarget ? (f) => updateHabit(f) : (f) => addHabit(f as any)}
          onCancel={() => { setShowForm(false); setEditTarget(null); }}
        />
      </Modal>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="px-5 pt-6 pb-4 flex-row items-start justify-between">
          <View>
            <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-1" style={{ fontFamily: "DMSans_500Medium" }}>
              Daily Ritual
            </Text>
            <Text className="text-white text-3xl" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
              Habits
            </Text>
          </View>
          {habits.length < 4 && (
            <TouchableOpacity
              onPress={() => setShowForm(true)}
              className="flex-row items-center gap-1 rounded-2xl px-4 py-2 border border-[#3B3B8F]"
              style={{ backgroundColor: "rgba(91,91,214,0.1)", marginTop: 8 }}
              activeOpacity={0.7}
            >
              <Text style={{ color: "#5B5BD6", fontSize: 16 }}>+</Text>
              <Text className="text-[#5B5BD6] text-sm" style={{ fontFamily: "DMSans_600SemiBold" }}>Add</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Progress bar */}
        {habits.length > 0 && (
          <View className="px-5 mb-5">
            <View className="flex-row justify-between mb-2">
              <Text className="text-[#6B6B8A] text-xs" style={{ fontFamily: "DMSans_400Regular" }}>
                {completedCount} of {habits.length} completed today
              </Text>
              <Text className="text-[#5B5BD6] text-xs font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                {Math.round((completedCount / habits.length) * 100)}%
              </Text>
            </View>
            <View className="h-1 rounded-full bg-[#2A2B45] overflow-hidden">
              <View
                className="h-full rounded-full bg-[#5B5BD6]"
                style={{ width: `${(completedCount / habits.length) * 100}%` }}
              />
            </View>
          </View>
        )}

        {/* Habit cards */}
        <View className="px-5 gap-3">
          {habits.map((habit) => {
            const endTime = shiftTime(habit.scheduledTime, habit.duration);
            const statusColor = STATUS_COLORS[habit.status];
            const showCheckIn = habit.status === "asking" && !habit.answeredViaPopup;
            const showManualOverride = habit.answeredViaPopup && !habit.manualChangeUsed &&
              (habit.status === "done" || habit.status === "missed");

            return (
              <View
                key={habit.id}
                className="rounded-2xl border overflow-hidden"
                style={{
                  borderColor: habit.status === "active" || habit.status === "done" ? "#3B3B8F" : habit.status === "asking" ? "#78350F" : "#2A2B45",
                  backgroundColor: habit.status === "asking" ? "#1C1507" : "#1E1F35",
                }}
              >
                <View className="p-4">
                  <View className="flex-row items-center gap-3">
                    {/* Emoji */}
                    <View
                      className="rounded-2xl items-center justify-center"
                      style={{
                        width: 48, height: 48,
                        backgroundColor: habit.status === "done" || habit.status === "active" ? "#3B3B8F" : "#2A2B45",
                      }}
                    >
                      <Text style={{ fontSize: 22, opacity: habit.status === "missed" ? 0.35 : 1 }}>
                        {habit.status === "done" ? "✓" : habit.emoji}
                      </Text>
                    </View>

                    {/* Info */}
                    <View className="flex-1">
                      <View className="flex-row items-center gap-2 flex-wrap">
                        <Text
                          className="text-white text-sm font-semibold"
                          style={{
                            fontFamily: "DMSans_600SemiBold",
                            color: habit.status === "done" ? "#8B8BF0" : habit.status === "missed" ? "#6B6B8A" : "white",
                            textDecorationLine: habit.status === "missed" ? "line-through" : "none",
                          }}
                        >
                          {habit.name}
                        </Text>
                        {habit.status !== "pending" && (
                          <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${statusColor}20` }}>
                            <Text style={{ color: statusColor, fontSize: 10, fontFamily: "DMSans_500Medium" }}>
                              {STATUS_LABELS[habit.status]}
                            </Text>
                          </View>
                        )}
                        {habit.calendarSync && habit.calendarSync !== "none" && (
                          <Text style={{ fontSize: 10 }}>{habit.calendarSync === "apple" ? "🍎" : "🗓"}</Text>
                        )}
                      </View>
                      <Text className="text-[#6B6B8A] text-xs mt-0.5" style={{ fontFamily: "DMSans_400Regular" }}>
                        {formatTime(habit.scheduledTime)} · {habit.duration} min
                      </Text>
                    </View>

                    {/* Actions */}
                    <View className="gap-2">
                      {showCheckIn && (
                        <TouchableOpacity
                          onPress={() => setPopupHabitId(habit.id)}
                          className="rounded-xl px-3 py-2"
                          style={{ backgroundColor: "#92400E" }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ color: "#FCD34D", fontSize: 11, fontFamily: "DMSans_600SemiBold" }}>Check in</Text>
                        </TouchableOpacity>
                      )}
                      <View className="flex-row gap-2">
                        <TouchableOpacity
                          onPress={() => setEditTarget(habit)}
                          className="rounded-xl px-2.5 py-1.5 bg-[#2A2B45]"
                          activeOpacity={0.7}
                        >
                          <Text style={{ color: "#6B6B8A", fontSize: 11, fontFamily: "DMSans_400Regular" }}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => confirmDelete(habit.id)}
                          className="rounded-xl px-2.5 py-1.5"
                          style={{ backgroundColor: "rgba(239,68,68,0.1)" }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ color: "#EF4444", fontSize: 11, fontFamily: "DMSans_400Regular" }}>Del</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {/* Manual override (one per day after popup) */}
                  {showManualOverride && (
                    <View className="mt-3 pt-3 flex-row gap-2" style={{ borderTopWidth: 1, borderTopColor: "#2A2B45" }}>
                      <TouchableOpacity
                        onPress={() => manualOverride(habit.id, "missed")}
                        disabled={habit.status === "missed"}
                        className="flex-1 rounded-xl py-2 items-center bg-[#2A2B45]"
                        style={{ opacity: habit.status === "missed" ? 0.4 : 1 }}
                        activeOpacity={0.7}
                      >
                        <Text style={{ color: "#6B6B8A", fontSize: 12, fontFamily: "DMSans_500Medium" }}>Mark missed</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => manualOverride(habit.id, "done")}
                        disabled={habit.status === "done"}
                        className="flex-1 rounded-xl py-2 items-center"
                        style={{ backgroundColor: habit.status === "done" ? "#3B3B8F80" : "#3B3B8F", opacity: habit.status === "done" ? 0.4 : 1 }}
                        activeOpacity={0.7}
                      >
                        <Text style={{ color: "white", fontSize: 12, fontFamily: "DMSans_600SemiBold" }}>Mark done ✓</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            );
          })}

          {/* Empty state */}
          {habits.length === 0 && (
            <View className="items-center py-14 px-6">
              <View className="w-16 h-16 rounded-2xl bg-[#1E1F35] border border-[#2A2B45] items-center justify-center mb-5">
                <Text style={{ fontSize: 32 }}>🎯</Text>
              </View>
              <Text className="text-white text-xl mb-2 text-center" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
                No habits yet
              </Text>
              <Text className="text-[#6B6B8A] text-sm text-center mb-7 leading-6" style={{ fontFamily: "DMSans_400Regular" }}>
                Add up to 4 daily habits. Set a time, a nudge reminder, and session length.
              </Text>
              <TouchableOpacity
                onPress={() => setShowForm(true)}
                className="rounded-2xl px-8 py-3.5"
                style={{ backgroundColor: "#3B3B8F" }}
                activeOpacity={0.8}
              >
                <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
                  Add your first habit
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Add more */}
          {habits.length > 0 && habits.length < 4 && (
            <TouchableOpacity
              onPress={() => setShowForm(true)}
              className="rounded-2xl py-4 items-center border"
              style={{ borderColor: "#2A2B45", borderStyle: "dashed" }}
              activeOpacity={0.7}
            >
              <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_500Medium" }}>
                + Add habit · {habits.length}/4
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
