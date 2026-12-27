import React, { memo, useCallback, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Reanimated, {
  cancelAnimation, Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue,
  withRepeat, withSequence, withSpring, withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Stop, Text as SvgText,
} from "react-native-svg";

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 60;

const DEG_PER_MIN = 6; // sixty minutes around the dial, like a kitchen timer
// Everything is drawn on a 320 x 320 canvas and scaled to the size asked for
const C = 160;
const BODY_R = 146;
const FACE_R = 76;

const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
};

/** The tomato's leaves, seen from above. They curl out from under the face, short of the numbers. */
const LEAVES = Array.from({ length: 6 }, (_, i) => {
  const mid = i * 60 + 12;
  const p = (deg: number, r: number) => {
    const { x, y } = at(mid + deg, r);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  };
  return `M${p(-27, FACE_R - 5)} C${p(-20, FACE_R + 11)} ${p(-4, FACE_R + 9)} ${p(13, FACE_R + 18)}`
    + ` C${p(12, FACE_R + 8)} ${p(17, FACE_R + 5)} ${p(24, FACE_R - 5)} Z`;
}).join(" ");

const Body = memo(function Body({ id, colors }: { id: string; colors: [string, string, string] }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 320">
      <Defs>
        <RadialGradient id={id} cx="36%" cy="28%" r="80%">
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="0.5" stopColor={colors[1]} />
          <Stop offset="1" stopColor={colors[2]} />
        </RadialGradient>
      </Defs>
      <Circle cx={C} cy={C} r={BODY_R} fill={`url(#${id})`} />
    </Svg>
  );
});

/** Everything that turns: the grip, the minute marks and the leaves. */
const Marks = memo(function Marks() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 320">
      <Circle
        cx={C} cy={C} r={BODY_R - 4} fill="none" stroke="#000000" strokeOpacity={0.16}
        strokeWidth={8} strokeDasharray={`${(Math.PI * (BODY_R - 4)) / 60}`}
      />
      {Array.from({ length: 60 }, (_, m) => {
        const big = m % 5 === 0;
        const a = at(m * DEG_PER_MIN, BODY_R - 13);
        const b = at(m * DEG_PER_MIN, BODY_R - (big ? 23 : 18));
        return (
          <Line
            key={m} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#FFF6EA"
            strokeOpacity={big ? 1 : 0.6} strokeWidth={big ? 2.5 : 1.5} strokeLinecap="round"
          />
        );
      })}
      {Array.from({ length: 12 }, (_, i) => (
        <G key={i} rotation={i * 30} origin={`${C}, ${C}`}>
          <SvgText
            x={C} y={C - BODY_R + 41} fill="#FFF6EA" fontSize={16}
            fontFamily="HankenGrotesk_600SemiBold" textAnchor="middle"
          >
            {i * 5}
          </SvgText>
        </G>
      ))}
      <Path d={LEAVES} fill="#2F6B35" />
    </Svg>
  );
});

const Shadow = memo(function Shadow() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 320">
      <Defs>
        <RadialGradient id="dialShadow" cx="50%" cy="50%" r="50%">
          <Stop offset="0.8" stopColor="#3A0A05" stopOpacity={0.3} />
          <Stop offset="1" stopColor="#3A0A05" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={C} cy={C} r={C} fill="url(#dialShadow)" />
    </Svg>
  );
});

/** The light, the face and the pointer. They stay put while the dial turns under them. */
const Front = memo(function Front() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 320">
      <Defs>
        <RadialGradient id="dialGloss" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.42} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="dialFace" cx="42%" cy="34%" r="75%">
          <Stop offset="0" stopColor="#FFFDF8" />
          <Stop offset="1" stopColor="#F1E6D6" />
        </RadialGradient>
      </Defs>
      <Ellipse cx={92} cy={76} rx={74} ry={34} fill="url(#dialGloss)" rotation={-44} origin="92, 76" />
      <Circle cx={C} cy={C + 3} r={FACE_R + 1} fill="#3A0A05" fillOpacity={0.22} />
      <Circle cx={C} cy={C} r={FACE_R} fill="url(#dialFace)" />
      <Path d={`M${C - 9} 5 L${C + 9} 5 L${C} 23 Z`} fill="#171534" stroke="#171534" strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
});

interface Props {
  size: number;
  /** Minutes under the pointer. */
  minutes: number;
  time: string;
  label: string;
  onBreak: boolean;
  running: boolean;
  /** Goes up each time the timer should ring. */
  rings: number;
  /** Set while the dial can be wound. */
  onWind?: (minutes: number) => void;
}

/** A tomato kitchen timer, seen from above. Turn it to set the time; it unwinds as time passes. */
export function TomatoDial({ size, minutes, time, label, onBreak, running, rings, onWind }: Props) {
  const still = useReducedMotion();
  const wound = useSharedValue(minutes);
  const winding = useSharedValue(false);
  const lastAngle = useSharedValue(0);
  const green = useSharedValue(onBreak ? 1 : 0);
  const orbit = useSharedValue(0);
  const shake = useSharedValue(0);

  // Small steps are time passing. Bigger ones, such as a new round, wind the dial there.
  useEffect(() => {
    if (winding.value) return;
    const jump = Math.abs(minutes - wound.value) > 0.5;
    wound.value = jump && !still
      ? withTiming(minutes, { duration: 900, easing: Easing.inOut(Easing.cubic) })
      : minutes;
  }, [minutes, still, winding, wound]);

  useEffect(() => {
    green.value = withTiming(onBreak ? 1 : 0, { duration: still ? 0 : 900 });
  }, [onBreak, still, green]);

  useEffect(() => {
    if (!running || still) return;
    orbit.value = withRepeat(
      withTiming(orbit.value + 360, { duration: 60_000, easing: Easing.linear }), -1
    );
    return () => cancelAnimation(orbit);
  }, [running, still, orbit]);

  useEffect(() => {
    if (rings === 0 || still) return;
    shake.value = withSequence(
      withRepeat(withSequence(withTiming(-5, { duration: 45 }), withTiming(5, { duration: 45 })), 9),
      withSpring(0, { damping: 6, stiffness: 260 })
    );
  }, [rings, still, shake]);

  const click = useCallback((m: number) => {
    Haptics.selectionAsync();
    onWind?.(m);
  }, [onWind]);

  const half = size / 2;
  const wind = Gesture.Pan()
    .enabled(!!onWind)
    .minDistance(4) // less than the tab swipe needs, so turning the dial never changes tab
    .onBegin((e) => {
      lastAngle.value = Math.atan2(e.y - half, e.x - half);
    })
    .onStart(() => {
      cancelAnimation(wound);
      winding.value = true;
    })
    .onUpdate((e) => {
      const angle = Math.atan2(e.y - half, e.x - half);
      let turned = angle - lastAngle.value;
      if (turned > Math.PI) turned -= 2 * Math.PI;
      if (turned < -Math.PI) turned += 2 * Math.PI;
      lastAngle.value = angle;
      if (Math.hypot(e.x - half, e.y - half) < size * 0.12) return; // too close to the middle to aim
      const before = Math.round(wound.value);
      const next = wound.value - (turned * 180) / Math.PI / DEG_PER_MIN;
      wound.value = Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, next));
      const after = Math.round(wound.value);
      if (after !== before) runOnJS(click)(after);
    })
    .onFinalize(() => {
      if (!winding.value) return;
      winding.value = false;
      wound.value = withSpring(Math.round(wound.value), { damping: 14, stiffness: 220 });
    });

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${shake.value}deg` }] }));
  const marksStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${-wound.value * DEG_PER_MIN}deg` }] }));
  const greenStyle = useAnimatedStyle(() => ({ opacity: green.value }));
  const orbitStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${orbit.value}deg` }] }));

  const step = (by: number) => onWind?.(Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(minutes) + by)));
  const bead = size * 0.026;

  return (
    <GestureDetector gesture={wind}>
      <View
        style={{ width: size, height: size }}
        accessible
        accessibilityRole={onWind ? "adjustable" : "timer"}
        accessibilityLabel={`${label}, ${time}`}
        accessibilityHint={onWind ? "Sets the focus length" : undefined}
        accessibilityActions={onWind ? [{ name: "increment" }, { name: "decrement" }] : undefined}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 5 : -5)}
      >
        <View style={[StyleSheet.absoluteFill, { transform: [{ translateY: size * 0.05 }] }]}>
          <Shadow />
        </View>
        <Reanimated.View style={[StyleSheet.absoluteFill, shakeStyle]}>
          <View style={StyleSheet.absoluteFill}>
            <Body id="dialRed" colors={["#F4593F", "#D5301F", "#8F1210"]} />
          </View>
          <Reanimated.View style={[StyleSheet.absoluteFill, greenStyle]}>
            <Body id="dialGreen" colors={["#9CC765", "#5E9A41", "#2C5F2B"]} />
          </Reanimated.View>
          <Reanimated.View style={[StyleSheet.absoluteFill, marksStyle]} renderToHardwareTextureAndroid>
            <Marks />
          </Reanimated.View>
          <View style={StyleSheet.absoluteFill}>
            <Front />
          </View>
          {running && (
            <Reanimated.View style={[StyleSheet.absoluteFill, orbitStyle]}>
              <View
                style={{
                  position: "absolute", left: half - bead / 2, top: half - (size * (FACE_R - 8)) / 320 - bead / 2,
                  width: bead, height: bead, borderRadius: bead / 2, backgroundColor: onBreak ? "#3F7D36" : "#D5301F",
                }}
              />
            </Reanimated.View>
          )}
          <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
            <Text
              maxFontSizeMultiplier={1.1}
              style={{
                fontFamily: "HankenGrotesk_500Medium", fontSize: size * 0.145, letterSpacing: -1,
                color: "#171534", fontVariant: ["tabular-nums"],
              }}
            >
              {time}
            </Text>
            <Text
              maxFontSizeMultiplier={1.2}
              style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 14, color: "#6D6B80" }}
            >
              {label}
            </Text>
          </View>
        </Reanimated.View>
      </View>
    </GestureDetector>
  );
}
