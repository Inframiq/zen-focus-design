import React, { useState, useEffect, useCallback, useRef } from "react";
import { Alert, AppState, ScrollView, Text, TouchableOpacity, useWindowDimensions, Vibration, View } from "react-native";
import * as Haptics from "expo-haptics";
import { SafeAreaView } from "react-native-safe-area-context";
import Reanimated, {
  FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { TomatoDial } from "@/components/TomatoDial";
import { useAuth } from "@/lib/auth-context";
import { localDateStr } from "@/lib/dates";
import { consumeFocusAutostart } from "@/lib/focus-signal";
import { queueSession, sendSessions } from "@/lib/focus-sync";
import { type FocusTimer, remainingSec } from "@/lib/focus-timer";
import {
  BREAK_SEC, type FinishedFocus, LONG_BREAK_SEC, MAX_ROUNDS, type Pomodoro, endRound, extend, newSet, pause,
  restore, resume, roundsDone, setFocusLength, setRounds, skipBreak, startRound, startSingle, tick, upcomingAlerts,
} from "@/lib/pomodoro";
import { setTimerAlerts } from "@/lib/reminders";
import { storage, STORAGE_KEYS } from "@/lib/storage";
import { useTabFocus } from "@/lib/tab-focus";

const TOMATO = "#C92A1C";
const LEAF = "#3F7D36";

// Ladder task durations in order (must match use-home-stats DEFAULT)
const LADDER_DURATIONS = [30, 60, 120, 180, 300];

async function accumulateFocusMinutes(minutes: number, endedAt: Date) {
  const today = localDateStr();
  if (localDateStr(endedAt) !== today) return; // finished on an earlier day, while the app was closed
  const saved = await storage.get<{ date: string; minutes: number }>(STORAGE_KEYS.FOCUS_MINUTES_TODAY);
  const current = saved?.date === today ? saved.minutes : 0;
  await storage.set(STORAGE_KEYS.FOCUS_MINUTES_TODAY, { date: today, minutes: current + minutes });
}

async function advanceLadderIfMatch(completedSeconds: number) {
  const today = localDateStr();
  const saved = await storage.get<{ date: string; count: number }>(STORAGE_KEYS.LADDER_PROGRESS);
  const count = saved?.date === today ? saved.count : 0;
  if (count >= LADDER_DURATIONS.length) return; // already complete
  if (LADDER_DURATIONS[count] === completedSeconds) {
    await storage.set(STORAGE_KEYS.LADDER_PROGRESS, { date: today, count: count + 1 });
  }
}

/** One dot per round: filled once done, ringed while it's the current one. */
function RoundDot({ done, current }: { done: boolean; current: boolean }) {
  const fill = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    fill.value = done ? withSpring(1, { damping: 9, stiffness: 180 }) : withTiming(0, { duration: 250 });
  }, [done, fill]);
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scale: fill.value }] }));
  return (
    <View
      style={{
        width: 14, height: 14, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center",
        borderColor: done || current ? TOMATO : "#D9CEC1",
      }}
    >
      <Reanimated.View style={[{ width: 14, height: 14, borderRadius: 7, backgroundColor: TOMATO }, fillStyle]} />
    </View>
  );
}

function PillButton({ label, icon, onPress, color }: {
  label: string; icon?: React.ComponentProps<typeof Feather>["name"]; onPress: () => void;
  /** Filled with this color; outlined without one. */
  color?: string;
}) {
  const ink = color ? "#FFFFFF" : "#171534";
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      style={{
        flex: 1, height: 58, borderRadius: 29, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
        backgroundColor: color ?? "transparent", borderWidth: color ? 0 : 1.5, borderColor: "#D9CEC1",
      }}
    >
      {icon && <Feather name={icon} size={17} color={ink} />}
      <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 16, color: ink }}>{label}</Text>
    </TouchableOpacity>
  );
}

function RoundsButton({ icon, label, onPress, disabled }: {
  icon: "minus" | "plus"; label: string; onPress: () => void; disabled: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={() => { Haptics.selectionAsync(); onPress(); }}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center",
        borderWidth: 1.5, borderColor: "#D9CEC1", opacity: disabled ? 0.35 : 1,
      }}
    >
      <Feather name={icon} size={16} color="#171534" />
    </TouchableOpacity>
  );
}

export default function FocusScreen() {
  const { session } = useAuth();
  const token = session?.access_token;
  const { width, height } = useWindowDimensions();
  const { isFocused } = useTabFocus(1);
  const [pomodoro, setPomodoro] = useState<Pomodoro>(() => newSet());
  const [now, setNow] = useState(() => Date.now());
  const [rings, setRings] = useState(0);
  const { timer, phase, round, rounds, single } = pomodoro;
  const { status } = timer;
  const remaining = remainingSec(timer, now);
  const onBreak = phase !== "focus";
  const waiting = status === "idle";

  const save = useCallback((next: Pomodoro) => {
    setPomodoro(next);
    setNow(Date.now());
    storage.set(STORAGE_KEYS.FOCUS_TIMER, next);
  }, []);

  // For everything the user does. When time runs out by itself, the alerts already
  // scheduled are still right, and one of them is just going off.
  const change = useCallback((next: Pomodoro) => {
    save(next);
    setTimerAlerts(upcomingAlerts(next));
  }, [save]);

  const lastCounted = useRef<number | null>(null);
  const count = useCallback((done: FinishedFocus) => {
    // Coming back to the app can check twice before the first result is drawn
    if (lastCounted.current === done.endedAt) return;
    lastCounted.current = done.endedAt;
    const endedAt = new Date(done.endedAt);
    accumulateFocusMinutes(done.minutes, endedAt);
    advanceLadderIfMatch(done.durationSec);
    queueSession({ minutes: done.minutes, endedAt: endedAt.toISOString() }).then(() => {
      if (token) sendSessions(token);
    });
  }, [token]);

  // Sessions finished while offline are sent once there's a connection again
  useEffect(() => {
    if (!token) return;
    sendSessions(token);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") sendSessions(token); });
    return () => sub.remove();
  }, [token]);

  // Pick up where it was left after the app was closed
  useEffect(() => {
    storage.get<Pomodoro | FocusTimer>(STORAGE_KEYS.FOCUS_TIMER).then((saved) => {
      if (saved) setPomodoro((p) => (p.timer.status === "idle" ? restore(saved, Date.now()) : p));
    });
  }, []);

  useEffect(() => {
    if (status !== "active") return;
    const check = () => {
      const at = Date.now();
      const { next, finished } = tick(pomodoro, at);
      if (next === pomodoro) {
        setNow(at);
        return;
      }
      if (finished) count(finished);
      save(next);
      setRings((n) => n + 1);
      Vibration.vibrate([0, 500, 200, 500]);
    };
    check();
    const id = setInterval(check, 1000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") check(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [pomodoro, status, count, save]);

  const latest = useRef(pomodoro);
  useEffect(() => { latest.current = pomodoro; }, [pomodoro]);

  useEffect(() => {
    if (!isFocused) return;
    consumeFocusAutostart().then((signal) => {
      if (!signal) return;
      const current = latest.current;
      const busy = current.timer.status === "active" || current.timer.status === "paused";
      if (busy && current.phase === "focus") {
        Alert.alert("A session is already running", "Finish or stop it before starting another.");
        return;
      }
      change(startSingle(current, signal.duration, Date.now(), signal.title));
    });
  }, [isFocused, change]);

  const wind = useCallback((minutes: number) => save(setFocusLength(latest.current, minutes * 60)), [save]);

  const time = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
  const label =
    status === "done" ? "Complete"
    : status === "paused" ? "Paused"
    : phase === "longBreak" ? "Long break"
    : phase === "break" ? "Break"
    : waiting ? "Ready" : "Focus";
  const headline =
    single ? timer.title ?? "Focus session"
    : phase === "longBreak" ? "All done. Rest well."
    : phase === "break" ? "Step away for a bit."
    : status === "active" ? "Stay with it."
    : status === "paused" ? "Take your time."
    : round > 1 ? `Ready for round ${round}?` : "Wind it up.";
  const done = roundsDone(pomodoro);
  const minutesText = (sec: number) => `${Math.round(sec / 60)} min`;

  const green = useSharedValue(0);
  useEffect(() => { green.value = withTiming(onBreak ? 1 : 0, { duration: 900 }); }, [onBreak, green]);
  const background = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(green.value, [0, 1], ["#FAF3EA", "#EDF3E2"]),
  }));

  const dialSize = Math.min(width - 40, height * 0.44, 380);

  return (
    <Reanimated.View style={[{ flex: 1 }, background]}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "space-evenly", paddingHorizontal: 20, paddingVertical: 20, gap: 20 }}
          showsVerticalScrollIndicator={false}
        >
          <Reanimated.View key={headline} entering={FadeInDown.duration(400)} style={{ alignItems: "center" }}>
            <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 32, color: "#171534", textAlign: "center" }}>
              {headline}
            </Text>
          </Reanimated.View>

          <TomatoDial
            size={dialSize}
            minutes={remaining / 60}
            time={time}
            label={label}
            onBreak={onBreak}
            running={status === "active" && isFocused}
            rings={rings}
            onWind={waiting ? wind : undefined}
          />

          <View style={{ alignItems: "center", gap: 10, minHeight: 92 }}>
            {!single && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 18, height: 40 }}>
                {waiting && (
                  <RoundsButton
                    icon="minus" label="Fewer rounds" disabled={rounds <= round}
                    onPress={() => save(setRounds(pomodoro, rounds - 1))}
                  />
                )}
                <View
                  style={{ flexDirection: "row", gap: 10 }}
                  accessible
                  accessibilityLabel={`${done} of ${rounds} rounds done`}
                >
                  {Array.from({ length: rounds }, (_, i) => (
                    <RoundDot key={i} done={i < done} current={!onBreak && i === round - 1} />
                  ))}
                </View>
                {waiting && (
                  <RoundsButton
                    icon="plus" label="More rounds" disabled={rounds >= MAX_ROUNDS}
                    onPress={() => save(setRounds(pomodoro, rounds + 1))}
                  />
                )}
              </View>
            )}
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: "#6D6B80", textAlign: "center" }}>
              {single
                ? status === "done" ? "Well done. Your focus grows stronger." : "One session, no breaks"
                : waiting && round === 1
                  ? `${rounds === 1 ? "1 round" : `${rounds} rounds, ${minutesText(BREAK_SEC)} breaks`}, then ${minutesText(LONG_BREAK_SEC)} off.\nTurn the dial to set your focus time.`
                  : `Round ${round} of ${rounds}`}
            </Text>
          </View>

          <View style={{ width: "100%", maxWidth: 420, gap: 6 }}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              {waiting && (
                <PillButton
                  label={round > 1 ? `Start round ${round}` : "Start focus"} icon="play" color={TOMATO}
                  onPress={() => change(startRound(pomodoro, Date.now()))}
                />
              )}
              {onBreak && status === "active" && (
                <PillButton label="Skip break" icon="skip-forward" color={LEAF} onPress={() => change(skipBreak(pomodoro, Date.now()))} />
              )}
              {!onBreak && status === "active" && (
                <>
                  <PillButton label="Pause" icon="pause" color={TOMATO} onPress={() => change(pause(pomodoro, Date.now()))} />
                  <PillButton label="5 min" icon="plus" onPress={() => change(extend(pomodoro, 300))} />
                </>
              )}
              {status === "paused" && (
                <>
                  <PillButton label="Resume" icon="play" color={TOMATO} onPress={() => change(resume(pomodoro, Date.now()))} />
                  <PillButton label={single ? "End" : "End round"} icon="square" onPress={() => change(endRound(pomodoro, Date.now()))} />
                </>
              )}
              {status === "done" && (
                <PillButton label="Back to the timer" color={TOMATO} onPress={() => change(endRound(pomodoro, Date.now()))} />
              )}
            </View>
            <View style={{ height: 40, alignItems: "center", justifyContent: "center" }}>
              {waiting && round > 1 && (
                <TouchableOpacity onPress={() => change(newSet(pomodoro.focusSec, rounds))} hitSlop={8} accessibilityRole="button">
                  <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 14, color: "#6D6B80" }}>Start over from round 1</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Reanimated.View>
  );
}
