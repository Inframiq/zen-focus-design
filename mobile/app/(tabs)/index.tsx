import React, { useEffect, useRef, useState } from "react";
import { type LayoutRectangle, View, Text, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { openTab, useTabFocus } from "@/lib/tab-focus";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth-context";
import { useFocusLock } from "@/hooks/use-focus-lock";
import FocusLockBanner from "@/components/FocusLockBanner";
import MonkThought from "@/components/MonkThought";
import AppGuard from "@/components/AppGuard";
import DisciplineTracker from "@/components/DisciplineTracker";
import QuickFocusFAB from "@/components/QuickFocusFAB";
import { useHomeStats } from "@/hooks/use-home-stats";
import { triggerFocusAutostart } from "@/lib/focus-signal";
import Svg, { Circle, Path } from "react-native-svg";

// ─── Design tokens (match web index.css) ──────────────────────────────────────
const C = {
  bg:        "#F8F6F3",   // hsl(40 20% 97%)
  card:      "#F5F0E8",   // hsl(40 25% 95%)
  muted:     "#EAE3DA",   // hsl(35 18% 91%)
  mutedFg:   "#6D6B80",   // hsl(235 15% 45%)
  fg:        "#171534",   // hsl(235 35% 15%)
  primary:   "#221B6B",   // hsl(235 55% 28%)
  accent:    "#C59B35",   // hsl(42 65% 58%)
  border:    "#E3DAD0",   // hsl(35 20% 88%)
};

// ─── Circular progress ring (matches web ProgressIndicators) ──────────────────
function ScoreRing({ value }: { value: number }) {
  const SIZE = 96;
  const SW = 7;
  const R = (SIZE - SW) / 2;
  const CIRC = 2 * Math.PI * R;
  const offset = CIRC - (value / 100) * CIRC;
  const isHigh = value >= 70;
  const trackColor = isHigh ? "#E8D08A" : C.muted;
  const fillColor  = isHigh ? "#C59B35" : C.primary;

  return (
    <View style={{ width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" }}>
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={SIZE/2} cy={SIZE/2} r={R} fill="none" stroke={trackColor} strokeWidth={SW} />
        <Circle cx={SIZE/2} cy={SIZE/2} r={R} fill="none" stroke={fillColor} strokeWidth={SW}
          strokeLinecap="round" strokeDasharray={CIRC} strokeDashoffset={offset} />
      </Svg>
      <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 26, letterSpacing: -0.7, color: C.fg, lineHeight: 28 }}>
        {value}
      </Text>
      <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 11, color: C.mutedFg }}>
        Score
      </Text>
    </View>
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { lock } = useFocusLock();
  const { stats, refetch } = useHomeStats();

  const { isFocused } = useTabFocus(0);
  useEffect(() => { if (isFocused) refetch(); }, [isFocused, refetch]);

  // The quote card redraws the screen many times a second, so it only runs while it can be seen
  const scrolled = useRef({ top: 0, height: 0 });
  const thoughtBox = useRef<LayoutRectangle | null>(null);
  const [thoughtSeen, setThoughtSeen] = useState(false);
  const checkThought = () => {
    const { top, height } = scrolled.current;
    const box = thoughtBox.current;
    setThoughtSeen(!!box && box.y < top + height && box.y + box.height > top);
  };

  const displayName =
    (user?.user_metadata?.display_name as string) ||
    user?.user_metadata?.full_name?.split(" ")[0] ||
    user?.email?.split("@")[0] || "Friend";

  const hour = new Date().getHours();
  const timeLabel =
    hour < 5  ? "Still night" :
    hour < 12 ? "Good morning" :
    hour < 17 ? "Good afternoon" :
    hour < 21 ? "Good evening" : "Good night";
  const subtitle =
    hour < 5  ? "Rest is part of the practice." :
    hour < 12 ? "Your mind is clearest now." :
    hour < 17 ? "Stay the course." :
    hour < 21 ? "What did you build today?" : "Reflect before you rest.";

  const { attentionScore, scoreDelta, hasYesterday, streak, ladderTasks, tasksDoneToday, ladderCompleteToday } = stats;
  const activeTask = ladderTasks[tasksDoneToday] ?? null;
  const scoreDeltaLabel = scoreDelta > 0 ? `+${scoreDelta} from yesterday` : scoreDelta < 0 ? `${scoreDelta} from yesterday` : hasYesterday === false ? "No score yesterday" : "Same as yesterday";
  const scoreDeltaColor = scoreDelta > 0 ? C.accent : scoreDelta < 0 ? "#EF4444" : C.mutedFg;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={100}
          onLayout={(e) => { scrolled.current.height = e.nativeEvent.layout.height; checkThought(); }}
          onScroll={(e) => { scrolled.current.top = e.nativeEvent.contentOffset.y; checkThought(); }}
        >
          {/* Header */}
          <View style={{ paddingHorizontal: 24, paddingTop: 32, paddingBottom: 8 }}>
            <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 4 }}>
              {timeLabel}
            </Text>
            <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 42, color: C.fg, lineHeight: 48, marginBottom: 4 }}>
              {displayName}
            </Text>
            <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg }}>
              {subtitle}
            </Text>
          </View>

          {/* Focus lock banner */}
          {lock && <FocusLockBanner />}

          {/* ── Attention Score card ─────────────────────────────────────── */}
          <View style={{
            marginHorizontal: 24, marginTop: 20, marginBottom: 12,
            backgroundColor: C.card, borderRadius: 24, padding: 20,
            flexDirection: "row", alignItems: "center", gap: 20,
            shadowColor: C.primary, shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.45, shadowRadius: 10, elevation: 28,
          }}>
            <ScoreRing value={attentionScore} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 2 }}>
                Attention score
              </Text>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 3 }}>
                <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 48, letterSpacing: -1.2, color: C.fg, lineHeight: 52 }}>
                  {attentionScore}
                </Text>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: C.mutedFg, marginBottom: 6 }}>/ 100</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Feather
                  name={scoreDelta > 0 ? "trending-up" : scoreDelta < 0 ? "trending-down" : "minus"}
                  size={12}
                  color={scoreDeltaColor}
                />
                <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 12, color: scoreDeltaColor }}>
                  {scoreDeltaLabel}
                </Text>
              </View>
            </View>
          </View>

          {/* ── Streak pill ──────────────────────────────────────────────── */}
          <View style={{
            marginHorizontal: 24, marginBottom: 12,
            backgroundColor: "#F0EAD8", borderRadius: 20, padding: 14,
            flexDirection: "row", alignItems: "center", gap: 14,
            borderWidth: 1, borderColor: "#E5D9BE",
            shadowColor: "#171534", shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.55, shadowRadius: 7, elevation: 20,
          }}>
            {/* Flame icon — emboss-accent when streak, emboss-muted otherwise (matches web icon-emboss-accent/icon-emboss) */}
            <View style={{
              width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center",
              borderWidth: 1,
              backgroundColor: streak > 0 ? "rgba(197,155,53,0.22)" : "#F5F2EC",
              borderColor: streak > 0 ? "rgba(255,255,255,0.50)" : "rgba(255,255,255,0.88)",
              shadowColor: streak > 0 ? "#C59B35" : "#000000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: streak > 0 ? 0.18 : 0.1,
              shadowRadius: streak > 0 ? 8 : 6,
              elevation: 3,
            }}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
                  stroke={streak > 0 ? C.accent : C.mutedFg}
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 14, color: C.fg }}>
                {streak > 0 ? `${streak}-day streak` : "Start your streak"}
              </Text>
              <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, marginTop: 1 }}>
                {streak > 0 ? "Keep the fire alive" : "Complete a focus session today"}
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 5 }}>
              {[...Array(7)].map((_, i) => (
                <View key={i} style={{
                  width: 8, height: 8, borderRadius: 4,
                  backgroundColor: i < streak ? C.accent : "rgba(197,155,53,0.2)",
                }} />
              ))}
            </View>
          </View>

          {/* ── Today's Focus Mission ────────────────────────────────────── */}
          {!lock && (
            <TouchableOpacity
              onPress={async () => {
                if (activeTask) {
                  await triggerFocusAutostart({ duration: activeTask.duration, title: activeTask.label });
                }
                openTab("focus");
              }}
              style={{
                marginHorizontal: 24, marginBottom: 20, borderRadius: 24,
                shadowColor: C.primary, shadowOffset: { width: 0, height: 12 },
                shadowOpacity: 0.65, shadowRadius: 10, elevation: 30,
              }}
              activeOpacity={0.93}
            >
              <LinearGradient
                colors={["hsl(235,55%,24%)", "hsl(248,48%,36%)", "hsl(262,42%,44%)"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ padding: 24, borderRadius: 24, overflow: "hidden" }}
              >
                {/* Warm glow */}
                <View style={{
                  position: "absolute", top: -40, right: -40, width: 160, height: 160,
                  borderRadius: 80, backgroundColor: "rgba(197,155,53,0.22)",
                }} />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 }}>
                  <Feather name="zap" size={11} color="rgba(255,255,255,0.4)" />
                  <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "rgba(255,255,255,0.4)" }}>
                    Today's focus mission
                  </Text>
                </View>

                {ladderCompleteToday ? (
                  <>
                    <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 28, color: "#FFFFFF", marginBottom: 6, lineHeight: 34 }}>
                      All 5 done!
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 20 }}>
                      <Feather name="check-circle" size={13} color={C.accent} />
                      <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.accent }}>
                        Day complete — streak continues
                      </Text>
                    </View>
                    <View style={{
                      backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 18,
                      paddingVertical: 16, alignItems: "center",
                      borderWidth: 1, borderColor: "rgba(255,255,255,0.12)",
                    }}>
                      <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 14, color: "rgba(255,255,255,0.5)" }}>
                        Come back tomorrow
                      </Text>
                    </View>
                  </>
                ) : activeTask ? (
                  <>
                    <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 28, color: "#FFFFFF", marginBottom: 6, lineHeight: 34 }}>
                      {activeTask.label}
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 20 }}>
                      <Feather name="clock" size={12} color="rgba(255,255,255,0.45)" />
                      <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "rgba(255,255,255,0.45)" }}>
                        {activeTask.duration < 60 ? `${activeTask.duration} seconds` : `${Math.floor(activeTask.duration/60)} minute${Math.floor(activeTask.duration/60)>1?"s":""}`} · Task {tasksDoneToday + 1} of 5
                      </Text>
                    </View>
                    <View style={{
                      backgroundColor: "rgba(255,255,255,0.13)", borderRadius: 18,
                      paddingVertical: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12,
                      borderWidth: 1, borderColor: "rgba(255,255,255,0.2)",
                    }}>
                      <View style={{
                        width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center",
                        backgroundColor: "rgba(255,255,255,0.15)",
                        shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.18, shadowRadius: 6, elevation: 3,
                      }}>
                        <Feather name="play" size={12} color="white" />
                      </View>
                      <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "#FFFFFF" }}>
                        Begin Session
                      </Text>
                    </View>
                  </>
                ) : null}
              </LinearGradient>
            </TouchableOpacity>
          )}

          {/* ── Attention Ladder ─────────────────────────────────────────── */}
          <View style={{
            marginHorizontal: 24, marginBottom: 20,
            backgroundColor: C.card, borderRadius: 24, padding: 20,
            shadowColor: C.primary, shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.45, shadowRadius: 10, elevation: 28,
          }}>
            {/* Header */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 20 }}>
              <View>
                <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg, marginBottom: 3 }}>
                  Attention ladder
                </Text>
                <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 26, color: C.fg }}>
                  {ladderCompleteToday ? "All Done!" : `Task ${tasksDoneToday + 1} of ${ladderTasks.length}`}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                {ladderCompleteToday ? (
                  <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 12, color: C.accent }}>Day complete ✦</Text>
                ) : ladderTasks[tasksDoneToday + 1] ? (
                  <>
                    <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.mutedFg }}>Next up</Text>
                    <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 12, color: C.accent, marginTop: 2 }}>
                      {ladderTasks[tasksDoneToday + 1].label}
                    </Text>
                  </>
                ) : null}
                {streak > 0 && (
                  <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: C.mutedFg, marginTop: 2 }}>{streak} day streak</Text>
                )}
              </View>
            </View>

            {/* Progress strip */}
            <View style={{ flexDirection: "row", gap: 4, marginBottom: 20 }}>
              {ladderTasks.map((_, i) => (
                <View key={i} style={{
                  flex: 1, height: 6, borderRadius: 3,
                  backgroundColor: i < tasksDoneToday
                    ? "rgba(34,27,107,0.35)"
                    : i === tasksDoneToday ? C.accent : C.muted,
                }} />
              ))}
            </View>

            {/* Task rows — reversed */}
            <View style={{ gap: 8 }}>
              {[...ladderTasks].reverse().map((task, i) => {
                const idx = ladderTasks.length - 1 - i;
                const isDone = idx < tasksDoneToday;
                const isActive = idx === tasksDoneToday;
                return (
                  <View key={task.level} style={{
                    flexDirection: "row", alignItems: "center", gap: 14,
                    borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12,
                    backgroundColor: isActive ? C.primary : isDone ? "#FDFAF4" : C.card,
                    borderWidth: isDone ? 1 : 0,
                    borderColor: isDone ? "#E8D49A" : "transparent",
                    shadowColor: isActive ? C.primary : isDone ? C.accent : "#171534",
                    shadowOffset: { width: 0, height: isActive ? 4 : isDone ? 2 : 1 },
                    shadowOpacity: isActive ? 0.28 : isDone ? 0.10 : 0.04,
                    shadowRadius: isActive ? 12 : isDone ? 8 : 4,
                    elevation: isActive ? 6 : isDone ? 3 : 1,
                  }}>
                    {/* Icon circle */}
                    <View style={{
                      width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", zIndex: 1,
                      backgroundColor: isActive
                        ? "rgba(255,255,255,0.2)"
                        : isDone
                        ? C.accent
                        : "rgba(109,107,128,0.12)",
                      shadowColor: isDone ? C.accent : "transparent",
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: isDone ? 0.35 : 0,
                      shadowRadius: isDone ? 6 : 0,
                      elevation: isDone ? 3 : 0,
                    }}>
                      {isDone
                        ? <Feather name="check" size={14} color="#FFFFFF" />
                        : isActive
                        ? <Text style={{ fontSize: 12, fontFamily: "HankenGrotesk_600SemiBold", color: "#FFFFFF" }}>{String(task.level)}</Text>
                        : <Feather name="lock" size={13} color={C.mutedFg} />}
                    </View>

                    <Text style={{
                      flex: 1, zIndex: 1,
                      fontFamily: isDone ? "HankenGrotesk_500Medium" : isActive ? "HankenGrotesk_600SemiBold" : "HankenGrotesk_400Regular",
                      fontSize: 14,
                      color: isActive ? "#FFFFFF" : isDone ? "#6B5A1E" : C.mutedFg,
                    }}>
                      {task.label}
                    </Text>

                    {isActive && (
                      <Text style={{ zIndex: 1, fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: "rgba(255,255,255,0.55)" }}>
                        Active
                      </Text>
                    )}
                    {isDone && (
                      <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 12, color: C.accent }}>
                        Done ✦
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* ── Monk Thought ─────────────────────────────────────────────── */}
          <View onLayout={(e) => { thoughtBox.current = e.nativeEvent.layout; checkThought(); }}>
            <MonkThought active={isFocused && thoughtSeen} />
          </View>

          {/* ── App Guard (Screen Guard) ──────────────────────────────────── */}
          <AppGuard />

          {/* ── Daily Discipline ─────────────────────────────────────────── */}
          <DisciplineTracker stats={stats} />
        </ScrollView>

        {/* ── Quick Focus FAB ──────────────────────────────────────────── */}
        <QuickFocusFAB />
      </SafeAreaView>
    </View>
  );
}
