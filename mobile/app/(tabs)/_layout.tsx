import React, { useEffect, useState, useCallback } from "react";
import { View, Text, TouchableOpacity, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { GestureDetector, Gesture } from "react-native-gesture-handler";
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
  type SharedValue,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { onOpenTab, TabFocusContext } from "@/lib/tab-focus";

// Screen components — rendered in the pager
import HomeScreen    from "./index";
import FocusScreen   from "./focus";
import CoachScreen   from "./coach";
import ProgressScreen from "./progress";
import ProfileScreen from "./profile";
import HabitsScreen  from "./habits";

const PRIMARY  = "#221B6B";
const MUTED_FG = "#6D6B80";
const BG       = "#F8F6F3";
const BORDER   = "#E3DAD0";

const SPRING = {
  damping: 42,
  stiffness: 420,
  mass: 0.75,
  overshootClamping: false,
  restDisplacementThreshold: 0.01,
  restSpeedThreshold: 0.01,
};

// All tabs — habits at index 5 is hidden from the bar but reachable via router
const TABS = [
  { name: "index",    path: "/",         label: "Home",     icon: "home",        Screen: HomeScreen,     showInBar: true  },
  { name: "focus",    path: "/focus",    label: "Focus",    icon: "crosshair",   Screen: FocusScreen,    showInBar: true  },
  { name: "coach",    path: "/coach",    label: "AI Monk",  icon: "feather",     Screen: CoachScreen,    showInBar: true  },
  { name: "progress", path: "/progress", label: "Progress", icon: "bar-chart-2", Screen: ProgressScreen, showInBar: true  },
  { name: "profile",  path: "/profile",  label: "Profile",  icon: "user",        Screen: ProfileScreen,  showInBar: true  },
  { name: "habits",   path: "/habits",   label: "Habits",   icon: "check-square",Screen: HabitsScreen,   showInBar: false },
] as const;

// Only the 5 visible tabs are swipeable
const SWIPE_COUNT = 5;

// Habits has no button of its own; it opens from Progress, so Progress stays lit
const LAST_BAR_INDEX = SWIPE_COUNT - 1;
const HABITS_BAR_INDEX = TABS.findIndex((t) => t.name === "progress");

// Pager position (0 = Home … 5 = Habits) → position of the highlight in the bar.
// It holds on the last button until halfway to Habits, so pulling past the edge of
// Profile doesn't move it.
function barPosition(translateX: number, W: number) {
  "worklet";
  const t = -translateX / W;
  if (t <= LAST_BAR_INDEX) return Math.max(0, t);
  const amt = Math.min(1, Math.max(0, (t - LAST_BAR_INDEX - 0.5) * 2));
  return LAST_BAR_INDEX + (HABITS_BAR_INDEX - LAST_BAR_INDEX) * amt;
}

// ── Tab bar item ─────────────────────────────────────────────────────────────
// Reads translateX (continuous float) so it fades in real-time as you drag,
// not just when the discrete activeIndex integer flips.
function TabItem({
  tabIndex,
  translateX,
  W,
  label,
  icon,
  onPress,
}: {
  tabIndex: number;
  translateX: SharedValue<number>;
  W: number;
  label: string;
  icon: string;
  onPress: () => void;
}) {
  // amt: 1.0 = fully focused, 0.0 = fully unfocused — updates every frame during drag
  const focusedStyle = useAnimatedStyle(() => {
    const t   = barPosition(translateX.value, W); // continuous float, e.g. 1.6 while dragging
    const amt = Math.max(0, 1 - Math.abs(t - tabIndex));
    return { opacity: amt };
  });

  const mutedStyle = useAnimatedStyle(() => {
    const t   = barPosition(translateX.value, W);
    const amt = Math.max(0, 1 - Math.abs(t - tabIndex));
    return { opacity: 1 - amt };
  });

  const scaleStyle = useAnimatedStyle(() => {
    const t   = barPosition(translateX.value, W);
    const amt = Math.max(0, 1 - Math.abs(t - tabIndex));
    return { transform: [{ scale: 0.92 + amt * 0.08 }] };
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 4 }}
      activeOpacity={0.7}
    >
      <Reanimated.View
        style={[
          { alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
          scaleStyle,
        ]}
      >
        {/* White (active) icon — fades in as finger drags toward this tab */}
        <Reanimated.View style={[{ alignItems: "center", position: "absolute" }, focusedStyle]}>
          <Feather name={icon as any} size={18} color="#FFFFFF" style={{ marginBottom: 2 }} />
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 9, color: "#FFFFFF", letterSpacing: 0.3 }}>
            {label}
          </Text>
        </Reanimated.View>

        {/* Muted icon — provides the container's intrinsic size */}
        <Reanimated.View style={[{ alignItems: "center" }, mutedStyle]}>
          <Feather name={icon as any} size={18} color={MUTED_FG} style={{ marginBottom: 2 }} />
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 9, color: MUTED_FG, letterSpacing: 0.3 }}>
            {label}
          </Text>
        </Reanimated.View>
      </Reanimated.View>
    </TouchableOpacity>
  );
}

// ── Tab bar ───────────────────────────────────────────────────────────────────
function TabBar({
  translateX,
  W,
  onTabPress,
}: {
  translateX: SharedValue<number>;
  W: number;
  onTabPress: (idx: number) => void;
}) {
  const insets  = useSafeAreaInsets();
  const barTabs = TABS.filter((t) => t.showInBar);
  const tabW    = W / barTabs.length;
  const pillW   = tabW * 0.72;

  // Single pill slides continuously across the bar as you drag
  const pillStyle = useAnimatedStyle(() => {
    const center = barPosition(translateX.value, W) * tabW + tabW / 2;
    return { transform: [{ translateX: center - pillW / 2 }] };
  });

  return (
    <View
      style={{
        backgroundColor: BG,
        borderTopWidth: 1,
        borderTopColor: BORDER,
        paddingBottom: insets.bottom + 4,
        shadowColor: PRIMARY,
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
        elevation: 10,
      }}
    >
      {/* Sliding pill lives behind all icons */}
      <Reanimated.View
        style={[
          {
            position: "absolute",
            top: 6,
            left: 0,
            width: pillW,
            bottom: insets.bottom + 10,
            borderRadius: 14,
            backgroundColor: PRIMARY,
          },
          pillStyle,
        ]}
      />

      <View style={{ flexDirection: "row", paddingTop: 6 }}>
        {barTabs.map((tab, i) => (
          <TabItem
            key={tab.name}
            tabIndex={i}
            translateX={translateX}
            W={W}
            label={tab.label}
            icon={tab.icon}
            onPress={() => onTabPress(i)}
          />
        ))}
      </View>
    </View>
  );
}

// ── Layout ────────────────────────────────────────────────────────────────────
export default function TabsLayout() {
  const { width: W } = useWindowDimensions();
  const pathname     = usePathname();

  // The route only matters for where to start; after that the pager is in charge
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(0, TABS.findIndex((t) => t.path === pathname))
  );

  // UI-thread copy so gesture callbacks don't capture stale JS state
  const activeIndexSV  = useSharedValue(activeIndex);
  const translateX     = useSharedValue(-activeIndex * W);

  // Keep the page aligned when the screen width changes
  useEffect(() => {
    translateX.value = -activeIndexSV.value * W;
  }, [W, activeIndexSV, translateX]);

  // Called from gesture onEnd and tab bar press
  const goToTab = useCallback((idx: number) => {
    setActiveIndex(idx);
    Haptics.selectionAsync();
  }, []);

  const slideTo = useCallback((idx: number) => {
    activeIndexSV.value = idx;
    translateX.value = withSpring(-idx * W, SPRING);
    setActiveIndex(idx);
  }, [W, activeIndexSV, translateX]);

  // Buttons and notifications that open a tab
  useEffect(() => onOpenTab((name) => slideTo(TABS.findIndex((t) => t.name === name))), [slideTo]);

  // ── Swipe gesture (runs on UI thread for zero-lag tracking) ──────────────
  const swipe = Gesture.Pan()
    .activeOffsetX([-18, 18])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      // Follow finger in real-time — clamped so you can't drag past the first/last tab
      const base    = -activeIndexSV.value * W;
      const raw     = base + e.translationX;
      const min     = -(SWIPE_COUNT - 1) * W;
      const max     = 0;
      // Add rubber-band resistance at the edges
      const overLeft  = raw < min ? (raw - min) * 0.2 : 0;
      const overRight = raw > max ? raw * 0.2 : 0;
      translateX.value = Math.max(min, Math.min(max, raw)) + overLeft + overRight;
    })
    .onEnd((e) => {
      const threshold = W * 0.3;
      const isSwipe   = Math.abs(e.velocityX) > 350 || Math.abs(e.translationX) > threshold;

      const prevIdx = activeIndexSV.value;
      let newIdx = prevIdx;
      if (isSwipe) {
        newIdx = e.translationX < 0
          ? Math.min(prevIdx + 1, SWIPE_COUNT - 1)
          : Math.max(prevIdx - 1, 0);
      }

      activeIndexSV.value = newIdx;
      // Pass the finger's velocity so the spring continues at swipe speed
      translateX.value = withSpring(-newIdx * W, { ...SPRING, velocity: e.velocityX });

      if (newIdx !== prevIdx) {
        runOnJS(goToTab)(newIdx);
      } else {
        translateX.value = withSpring(-prevIdx * W, { ...SPRING, velocity: e.velocityX });
      }
    });

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <TabFocusContext.Provider value={{ activeIndex }}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        {/* ── Pager ── */}
        <GestureDetector gesture={swipe}>
          <View style={{ flex: 1, overflow: "hidden" }}>
            <Reanimated.View
              style={[
                {
                  flexDirection: "row",
                  height: "100%",
                  width: TABS.length * W,
                },
                containerStyle,
              ]}
            >
              {TABS.map(({ Screen }, i) => (
                <View key={i} style={{ width: W, height: "100%", overflow: "hidden" }}>
                  <Screen />
                </View>
              ))}
            </Reanimated.View>
          </View>
        </GestureDetector>

        {/* ── Tab bar — driven by translateX for continuous real-time sync ── */}
        <TabBar
          translateX={translateX}
          W={W}
          onTabPress={(idx) => {
            slideTo(idx);
            Haptics.selectionAsync();
          }}
        />
      </View>
    </TabFocusContext.Provider>
  );
}
