import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  Modal, Platform, Alert, AppState,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useAuth } from "@/lib/auth-context";
import ConfirmModal from "@/components/ConfirmModal";
import { removeHabitEvent, syncHabitEvent } from "@/lib/calendars";
import { syncHabits } from "@/lib/habits-sync";
import {
  type Habit, type HabitsState, type HabitStatus, type CalendarSync,
  loadHabits, saveHabits, computeStatus, rolloverHabits,
  scheduleHabitNudge, cancelHabitNudge, ensureHabitNudges, todayStr,
} from "@/lib/habits-storage";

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

const EMOJIS = ["📚","🏋️","🧘","✍️","🎯","💧","🌅","🎵","🏃","🍎","🛌","🧠","🎨","💊","🌿","🔥","⚡"];
const NUDGE_OPTIONS: (10 | 15)[] = [10, 15];

function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2,"0")} ${h >= 12 ? "PM" : "AM"}`;
}

// ─── Form sheet ────────────────────────────────────────────────────────────────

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

  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      {/* Header — fixed above scroll, clear of status bar */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
        <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 24, color: C.fg }}>
          {initial ? "Edit Habit" : "New Habit"}
        </Text>
        <TouchableOpacity onPress={onCancel} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg }}>Cancel</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1, paddingHorizontal: 20 }}
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
      >
          {/* Emoji + Name */}
          <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2, marginBottom: 8 }}>Habit</Text>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 24 }}>
            <TouchableOpacity
              onPress={() => setShowEmojiPicker((v) => !v)}
              style={{ width: 56, height: 56, backgroundColor: C.card, borderRadius: 18, borderWidth: 1.5, borderColor: C.border, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ fontSize: 24 }}>{form.emoji}</Text>
            </TouchableOpacity>
            <TextInput
              style={{
                flex: 1, height: 56, backgroundColor: C.card, color: C.fg,
                borderRadius: 18, paddingHorizontal: 16, fontSize: 14,
                borderWidth: 1.5, borderColor: C.border, fontFamily: "DMSans_400Regular",
              }}
              placeholder="e.g. Morning run"
              placeholderTextColor={C.mutedFg}
              value={form.name}
              onChangeText={(v) => set("name", v)}
              maxLength={32}
            />
          </View>

          {/* Emoji picker */}
          {showEmojiPicker && (
            <View style={{
              backgroundColor: C.card, borderRadius: 18, padding: 12,
              flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24,
              borderWidth: 1, borderColor: C.border,
            }}>
              {EMOJIS.map((e) => (
                <TouchableOpacity
                  key={e}
                  onPress={() => { set("emoji", e); setShowEmojiPicker(false); }}
                  style={{
                    width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center",
                    backgroundColor: form.emoji === e ? C.primary : "transparent",
                  }}
                >
                  <Text style={{ fontSize: 20 }}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Scheduled time */}
          <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2, marginBottom: 8 }}>Scheduled Time</Text>
          <TouchableOpacity
            onPress={() => setShowTimePicker((v) => !v)}
            style={{ backgroundColor: C.card, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 16, marginBottom: 24, borderWidth: 1.5, borderColor: C.border }}
          >
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.fg }}>
              {formatTime(form.scheduledTime)}
            </Text>
          </TouchableOpacity>
          {showTimePicker && (
            <DateTimePicker
              value={timeDate}
              mode="time"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={(_, d) => {
                // Android's is a dialog that closes itself; the iOS wheel stays open while turning
                if (Platform.OS !== "ios") setShowTimePicker(false);
                if (d) {
                  const hh = String(d.getHours()).padStart(2, "0");
                  const mm = String(d.getMinutes()).padStart(2, "0");
                  set("scheduledTime", `${hh}:${mm}`);
                }
              }}
            />
          )}

          {/* Nudge before */}
          <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2, marginBottom: 8 }}>Remind Me Before</Text>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 24 }}>
            {NUDGE_OPTIONS.map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => set("nudgeBefore", n)}
                style={{
                  flex: 1, borderRadius: 18, paddingVertical: 12, alignItems: "center",
                  borderWidth: 1.5,
                  borderColor: form.nudgeBefore === n ? C.primary : C.border,
                  backgroundColor: form.nudgeBefore === n ? C.primary : C.card,
                }}
                activeOpacity={0.7}
              >
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 14, color: form.nudgeBefore === n ? "#F5F0E8" : C.mutedFg }}>
                  {n} min
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Duration */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2 }}>Duration</Text>
            <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: C.primary }}>{form.duration} min</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
            {[5, 10, 15, 20, 30, 45, 60, 90, 120].map((d) => (
              <TouchableOpacity
                key={d}
                onPress={() => set("duration", d)}
                style={{
                  borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8,
                  borderWidth: 1.5,
                  borderColor: form.duration === d ? C.primary : C.border,
                  backgroundColor: form.duration === d ? C.primary : C.card,
                }}
                activeOpacity={0.7}
              >
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: form.duration === d ? "#F5F0E8" : C.mutedFg }}>
                  {d} min
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Calendar sync */}
          <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2, marginBottom: 8 }}>📅 Sync to Calendar</Text>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
            {(["none", "apple", "google"] as CalendarSync[]).map((opt) => {
              const label = opt === "none" ? "None" : opt === "apple" ? "🍎 Apple" : "🗓 Google";
              const active = form.calendarSync === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  onPress={() => set("calendarSync", opt)}
                  style={{
                    flex: 1, borderRadius: 18, paddingVertical: 12, alignItems: "center",
                    borderWidth: 1.5,
                    borderColor: active ? C.primary : C.border,
                    backgroundColor: active ? C.primary : C.card,
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: active ? "#F5F0E8" : C.mutedFg }}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {form.calendarSync !== "none" && (
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, lineHeight: 18, marginBottom: 24 }}>
              {form.calendarSync === "apple"
                ? "Creates a recurring daily event in your Apple Calendar."
                : "Creates a recurring daily event in your Google Calendar."}
            </Text>
          )}
      </ScrollView>

      {/* Save button */}
      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 }}>
        <TouchableOpacity
          onPress={() => valid && onSave(form)}
          disabled={!valid}
          style={{
            borderRadius: 18, paddingVertical: 18, alignItems: "center",
            backgroundColor: valid ? C.primary : C.muted,
            shadowColor: valid ? C.primary : "transparent",
            shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: valid ? 6 : 0,
          }}
          activeOpacity={0.85}
        >
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: valid ? "#F5F0E8" : C.mutedFg }}>
            {initial ? "Save Changes" : "Add Habit"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Completion popup ──────────────────────────────────────────────────────────

interface CompletionPopupProps {
  habit: Habit;
  onAnswer: (done: boolean) => void;
  onClose: () => void;
}

function CompletionPopup({ habit, onAnswer, onClose }: CompletionPopupProps) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, backgroundColor: "rgba(23,21,52,0.5)" }}>
        <View style={{
          width: "100%", borderRadius: 24, backgroundColor: C.card,
          borderWidth: 1, borderColor: C.border, overflow: "hidden",
          shadowColor: C.fg, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 24, elevation: 20,
        }}>
          <View style={{ height: 4, backgroundColor: C.primary }} />
          <View style={{ padding: 28, alignItems: "center" }}>
            <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.muted, alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
              <Text style={{ fontSize: 32 }}>{habit.emoji}</Text>
            </View>
            <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 22, color: C.fg, marginBottom: 6, textAlign: "center" }}>
              {habit.name}
            </Text>
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg, textAlign: "center", lineHeight: 22, marginBottom: 24 }}>
              Your {habit.duration}-min session just ended.{"\n"}Did you complete it?
            </Text>
            <TouchableOpacity
              onPress={() => onAnswer(true)}
              style={{
                width: "100%", borderRadius: 18, paddingVertical: 16, alignItems: "center", marginBottom: 10,
                backgroundColor: C.primary,
                shadowColor: C.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
              }}
              activeOpacity={0.85}
            >
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: "#F5F0E8" }}>
                Yes, I completed it ✓
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => onAnswer(false)}
              style={{ width: "100%", borderRadius: 18, paddingVertical: 16, alignItems: "center", backgroundColor: C.muted }}
              activeOpacity={0.7}
            >
              <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 15, color: C.mutedFg }}>
                Not this time
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Status meta ───────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<HabitStatus, string> = {
  pending: "#6D6B80",
  active: "#221B6B",
  asking: "#C59B35",
  done: "#221B6B",
  missed: "#6D6B80",
};
const STATUS_LABELS: Record<HabitStatus, string> = {
  pending: "Upcoming",
  active: "In progress",
  asking: "Check in",
  done: "Done ✓",
  missed: "Missed",
};

// ─── Main screen ───────────────────────────────────────────────────────────────

export default function HabitsScreen() {
  const { session } = useAuth();
  const [habitsState, setHabitsState] = useState<HabitsState>({ habits: [], lastResetDate: todayStr() });
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<Habit | null>(null);
  const [popupHabitId, setPopupHabitId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const token = session?.access_token;

  const { habits } = habitsState;
  const completedCount = habits.filter((h) => h.status === "done").length;

  // The latest state, so changes made after an await don't undo newer ones
  const latest = useRef(habitsState);
  const change = useCallback((fn: (s: HabitsState) => HabitsState) => {
    const next = fn(latest.current);
    if (next === latest.current) return;
    latest.current = next;
    setHabitsState(next);
    saveHabits(next);
  }, []);

  // New day → reset; time passed → pending / active / asking
  const refresh = useCallback(() => change((s) => {
    const today = rolloverHabits(s);
    const updated = today.habits.map((h) => ({ ...h, status: computeStatus(h) }));
    const changed = updated.some((h, i) => h.status !== today.habits[i].status);
    return changed ? { ...today, habits: updated } : today;
  }), [change]);

  useEffect(() => {
    loadHabits().then((s) => {
      change(() => s);
      refresh();
      setLoaded(true);
      ensureHabitNudges(s.habits);
    });
  }, [change, refresh]);

  useEffect(() => {
    if (!loaded) return;
    const tick = () => {
      refresh();
      if (token) syncHabits(token, latest.current); // only sends if something changed
    };
    tick();
    const id = setInterval(tick, 30000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") tick(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [loaded, token, refresh, habitsState]);

  /** Schedules the reminder and calendar event for a new or edited habit, then stores it. */
  const saveHabit = async (before: Habit | undefined, habit: Habit) => {
    if (saving) return;
    setSaving(true);
    await cancelHabitNudge(before?.notificationId);
    const notificationId = await scheduleHabitNudge(habit);
    const { eventId, error } = await syncHabitEvent(before, habit);
    const saved: Habit = {
      ...habit,
      notificationId,
      calendarEventId: eventId,
      calendarSync: eventId ? habit.calendarSync : undefined,
    };
    change((s) => ({
      ...s,
      habits: before
        // Keep today's progress, which may have moved on meanwhile
        ? s.habits.map((h) => h.id === saved.id ? { ...saved, status: h.status, answeredViaPopup: h.answeredViaPopup, manualChangeUsed: h.manualChangeUsed } : h)
        : [...s.habits, saved].slice(0, 4),
    }));
    refresh();
    setSaving(false);
    setShowForm(false);
    setEditTarget(null);
    if (error) Alert.alert("Habit saved, but not in your calendar", error);
  };

  const addHabit = (form: FormState) => saveHabit(undefined, {
    ...form,
    id: Math.random().toString(36).slice(2),
    name: form.name.trim(),
    status: "pending",
    nudgeSent: false,
    answeredViaPopup: false,
    manualChangeUsed: false,
  });

  const updateHabit = (form: FormState) => {
    if (editTarget) saveHabit(editTarget, { ...editTarget, ...form, name: form.name.trim() });
  };

  const deleteHabit = async (id: string) => {
    const habit = habits.find((h) => h.id === id);
    setDeleteId(null);
    change((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
    await cancelHabitNudge(habit?.notificationId);
    await removeHabitEvent(habit?.calendarEventId);
  };

  const patchHabit = (id: string, patch: Partial<Habit>) =>
    change((s) => ({ ...s, habits: s.habits.map((h) => h.id === id ? { ...h, ...patch } : h) }));

  const answerPopup = (id: string, done: boolean) => {
    setPopupHabitId(null);
    patchHabit(id, { status: done ? "done" : "missed", answeredViaPopup: true });
  };

  const manualOverride = (id: string, status: "done" | "missed") =>
    patchHabit(id, { status, manualChangeUsed: true });

  const popupHabit = habits.find((h) => h.id === popupHabitId);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={["top"]}>
      {popupHabit && <CompletionPopup habit={popupHabit} onAnswer={(done) => answerPopup(popupHabit.id, done)} onClose={() => setPopupHabitId(null)} />}

      <ConfirmModal
        visible={!!deleteId}
        title="Delete habit?"
        message="This removes the habit, its reminder and its calendar event."
        confirmLabel="Delete"
        onConfirm={() => deleteId && deleteHabit(deleteId)}
        onCancel={() => setDeleteId(null)}
      />

      <Modal
        visible={showForm || !!editTarget}
        animationType="slide"
        onRequestClose={() => { setShowForm(false); setEditTarget(null); }}
      >
        <HabitForm
          initial={editTarget ?? undefined}
          onSave={editTarget ? (f) => updateHabit(f) : (f) => addHabit(f)}
          onCancel={() => { setShowForm(false); setEditTarget(null); }}
        />
      </Modal>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 28, paddingBottom: 16, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
          <View>
            <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 11, color: C.mutedFg, letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>
              Daily Ritual
            </Text>
            <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 32, color: C.fg }}>
              Habits
            </Text>
          </View>
          {habits.length < 4 && (
            <TouchableOpacity
              onPress={() => setShowForm(true)}
              style={{
                flexDirection: "row", alignItems: "center", gap: 4,
                borderRadius: 18, paddingHorizontal: 16, paddingVertical: 8,
                borderWidth: 1.5, borderColor: C.primary,
                backgroundColor: "rgba(34,27,107,0.08)", marginTop: 8,
              }}
              activeOpacity={0.7}
            >
              <Text style={{ color: C.primary, fontSize: 16 }}>+</Text>
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: C.primary }}>Add</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Progress bar */}
        {habits.length > 0 && (
          <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg }}>
                {completedCount} of {habits.length} completed today
              </Text>
              <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: C.primary }}>
                {Math.round((completedCount / habits.length) * 100)}%
              </Text>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: C.muted, overflow: "hidden" }}>
              <View
                style={{ height: "100%", borderRadius: 3, backgroundColor: C.primary, width: `${(completedCount / habits.length) * 100}%` }}
              />
            </View>
          </View>
        )}

        {/* Habit cards */}
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          {habits.map((habit) => {
            const statusColor = STATUS_COLORS[habit.status];
            const showCheckIn = habit.status === "asking" && !habit.answeredViaPopup;
            const showManualOverride = habit.answeredViaPopup && !habit.manualChangeUsed &&
              (habit.status === "done" || habit.status === "missed");

            // Solid: Android draws the card's shadow through a see-through background
            const cardBg = habit.status === "asking"
              ? "#F4EFE4"
              : habit.status === "active"
              ? "#EBE9EB"
              : C.card;
            const cardBorder = habit.status === "active" || habit.status === "done"
              ? "rgba(34,27,107,0.3)"
              : habit.status === "asking"
              ? "rgba(197,155,53,0.4)"
              : C.border;

            return (
              <View
                key={habit.id}
                style={{
                  borderRadius: 20, borderWidth: 1.5, borderColor: cardBorder,
                  backgroundColor: cardBg,
                  shadowColor: C.fg, shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
                }}
              >
                <View style={{ padding: 16 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    {/* Emoji */}
                    <View
                      style={{
                        width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center",
                        backgroundColor: habit.status === "done" || habit.status === "active"
                          ? "rgba(34,27,107,0.12)"
                          : C.muted,
                      }}
                    >
                      <Text style={{ fontSize: 22, opacity: habit.status === "missed" ? 0.35 : 1 }}>
                        {habit.status === "done" ? "✓" : habit.emoji}
                      </Text>
                    </View>

                    {/* Info */}
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <Text style={{
                          fontFamily: "DMSans_600SemiBold", fontSize: 14,
                          color: habit.status === "done" ? C.primary : habit.status === "missed" ? C.mutedFg : C.fg,
                          textDecorationLine: habit.status === "missed" ? "line-through" : "none",
                        }}>
                          {habit.name}
                        </Text>
                        {habit.status !== "pending" && (
                          <View style={{ borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: `${statusColor}18` }}>
                            <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: statusColor }}>
                              {STATUS_LABELS[habit.status]}
                            </Text>
                          </View>
                        )}
                        {habit.calendarSync && habit.calendarSync !== "none" && (
                          <Text style={{ fontSize: 10 }}>{habit.calendarSync === "apple" ? "🍎" : "🗓"}</Text>
                        )}
                      </View>
                      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, marginTop: 2 }}>
                        {formatTime(habit.scheduledTime)} · {habit.duration} min
                      </Text>
                    </View>

                    {/* Actions */}
                    <View style={{ gap: 8 }}>
                      {showCheckIn && (
                        <TouchableOpacity
                          onPress={() => setPopupHabitId(habit.id)}
                          style={{ borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "rgba(197,155,53,0.15)", borderWidth: 1, borderColor: "rgba(197,155,53,0.4)" }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 11, color: C.accent }}>Check in</Text>
                        </TouchableOpacity>
                      )}
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <TouchableOpacity
                          onPress={() => setEditTarget(habit)}
                          style={{ borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: C.muted }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: C.mutedFg }}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setDeleteId(habit.id)}
                          style={{ borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: "rgba(220,38,38,0.08)" }}
                          activeOpacity={0.7}
                        >
                          <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "#DC2626" }}>Del</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {/* Manual override */}
                  {showManualOverride && (
                    <View style={{ marginTop: 12, paddingTop: 12, flexDirection: "row", gap: 8, borderTopWidth: 1, borderTopColor: C.border }}>
                      <TouchableOpacity
                        onPress={() => manualOverride(habit.id, "missed")}
                        disabled={habit.status === "missed"}
                        style={{ flex: 1, borderRadius: 12, paddingVertical: 8, alignItems: "center", backgroundColor: C.muted, opacity: habit.status === "missed" ? 0.4 : 1 }}
                        activeOpacity={0.7}
                      >
                        <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 12, color: C.mutedFg }}>Mark missed</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => manualOverride(habit.id, "done")}
                        disabled={habit.status === "done"}
                        style={{ flex: 1, borderRadius: 12, paddingVertical: 8, alignItems: "center", backgroundColor: habit.status === "done" ? "rgba(34,27,107,0.4)" : C.primary, opacity: habit.status === "done" ? 0.5 : 1 }}
                        activeOpacity={0.7}
                      >
                        <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: "#F5F0E8" }}>Mark done ✓</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            );
          })}

          {/* Empty state */}
          {habits.length === 0 && (
            <View style={{ alignItems: "center", paddingVertical: 56, paddingHorizontal: 24 }}>
              <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border, alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
                <Text style={{ fontSize: 32 }}>🎯</Text>
              </View>
              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 22, color: C.fg, marginBottom: 8, textAlign: "center" }}>
                No habits yet
              </Text>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg, textAlign: "center", lineHeight: 22, marginBottom: 28 }}>
                Add up to 4 daily habits. Set a time, a nudge reminder, and session length.
              </Text>
              <TouchableOpacity
                onPress={() => setShowForm(true)}
                style={{
                  borderRadius: 18, paddingHorizontal: 32, paddingVertical: 14,
                  backgroundColor: C.primary,
                  shadowColor: C.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
                }}
                activeOpacity={0.85}
              >
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: "#F5F0E8" }}>
                  Add your first habit
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Add more */}
          {habits.length > 0 && habits.length < 4 && (
            <TouchableOpacity
              onPress={() => setShowForm(true)}
              style={{ borderRadius: 18, paddingVertical: 16, alignItems: "center", borderWidth: 1.5, borderColor: C.border, borderStyle: "dashed" }}
              activeOpacity={0.7}
            >
              <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 14, color: C.mutedFg }}>
                + Add habit · {habits.length}/4
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
