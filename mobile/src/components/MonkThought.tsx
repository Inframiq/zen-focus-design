import React, { useState, useCallback, useEffect } from "react";
import { AppState, View, Text, TouchableOpacity } from "react-native";
import Animated, {
  cancelAnimation, Easing, FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming,
} from "react-native-reanimated";

/** `seconds` is how long the card stays before the next one. */
const THOUGHTS = [
  { quote: "Where attention goes, life follows.", author: "Ancient Proverb", seconds: 15 },
  { quote: "One hour of deep focus is worth five hours of scattered effort.", author: "Cal Newport", seconds: 20 },
  { quote: "Distraction is the enemy of vision.", author: "T.D. Jakes", seconds: 15 },
  { quote: "Your attention is your most precious resource. Guard it.", author: "Unknown", seconds: 15 },
  { quote: "The successful warrior is the average man with laser-like focus.", author: "Bruce Lee", seconds: 20 },
  { quote: "Do one thing at a time, and while doing it put your whole soul into it.", author: "Swami Vivekananda", seconds: 25 },
  { quote: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln", seconds: 25 },
  { quote: "We don't rise to the level of our goals. We fall to the level of our systems.", author: "James Clear", seconds: 25 },
  { quote: "We are what we repeatedly do. Excellence is not an act but a habit.", author: "Aristotle", seconds: 25 },
  { quote: "Every action you take is a vote for the person you wish to become.", author: "James Clear", seconds: 20 },
  { quote: "The mind is everything. What you think, you become.", author: "Buddha", seconds: 15 },
  { quote: "The quieter you become, the more you can hear.", author: "Ram Dass", seconds: 15 },
  { quote: "Deep work is the superpower of the 21st century.", author: "Cal Newport", seconds: 15 },
  { quote: "What you protect is what you become.", author: "Unknown", seconds: 10 },
  { quote: "Done is better than perfect.", author: "Sheryl Sandberg", seconds: 10 },
  { quote: "Win the morning, win the day.", author: "Tim Ferriss", seconds: 10 },
  { quote: "The obstacle is the way.", author: "Marcus Aurelius", seconds: 10 },
  { quote: "Progress, not perfection.", author: "Unknown", seconds: 10 },
  { quote: "Master your mind or it will master you.", author: "Unknown", seconds: 15 },
  { quote: "Silence your mind. Sharpen your focus. Execute.", author: "Unknown", seconds: 15 },
];

/** A quote that moves on by itself while it can be seen. Tap for the next one. */
export default function MonkThought({ active }: { active: boolean }) {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * THOUGHTS.length));
  const thought = THOUGHTS[index];

  const next = useCallback(() => {
    setIndex((i) => (i + 1) % THOUGHTS.length);
  }, []);

  const [inFront, setInFront] = useState(AppState.currentState !== "background");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setInFront(state === "active"));
    return () => sub.remove();
  }, []);

  const progress = useSharedValue(0);
  const running = active && inFront;
  useEffect(() => {
    if (!running) return;
    const ms = THOUGHTS[index].seconds * 1000;
    progress.value = 0;
    // Shows time passing, so it runs with reduced motion too
    progress.value = withTiming(1, { duration: ms, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    const timer = setTimeout(next, ms);
    return () => {
      clearTimeout(timer);
      cancelAnimation(progress);
      progress.value = 0;
    };
  }, [index, running, next, progress]);
  const progressStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <TouchableOpacity
      onPress={next}
      activeOpacity={0.92}
      style={{
        marginHorizontal: 20,
        marginBottom: 20,
        borderRadius: 24,
        shadowColor: "#221B6B",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.65,
        shadowRadius: 10,
        elevation: 30,
      }}
    >
      <View
        style={{
          padding: 28,
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: "#2A2B6E",
        }}
      >
        {/* Warm glow top-right */}
        <View
          style={{
            position: "absolute",
            top: -20,
            right: -20,
            width: 140,
            height: 140,
            borderRadius: 70,
            backgroundColor: "rgba(232,168,56,0.12)",
          }}
        />

        <Text
          style={{
            fontFamily: "HankenGrotesk_500Medium",
            fontSize: 12,
            color: "rgba(255,255,255,0.5)",
            marginBottom: 20,
          }}
        >
          — Monk thought
        </Text>

        {/* Big quote mark */}
        <Text
          style={{
            position: "absolute",
            top: 32,
            right: 24,
            fontFamily: "Marcellus_400Regular",
            fontSize: 80,
            color: "rgba(232,168,56,0.18)",
            lineHeight: 80,
          }}
        >
          “
        </Text>

        <Animated.View key={index} entering={FadeIn.duration(600)}>
          {/* Quote */}
          <Text
            style={{
              fontFamily: "Marcellus_400Regular",
              fontSize: 22,
              color: "#FFFFFF",
              lineHeight: 32,
              minHeight: 96, // three lines, so the page below stays put
              marginBottom: 12,
            }}
          >
            {thought.quote}
          </Text>

          <Text
            style={{
              fontFamily: "HankenGrotesk_400Regular",
              fontSize: 12,
              color: "rgba(255,255,255,0.4)",
              marginBottom: 20,
            }}
          >
            — {thought.author}
          </Text>
        </Animated.View>

        {/* Fills up until the next quote */}
        <View style={{ height: 2, borderRadius: 1, backgroundColor: "rgba(255,255,255,0.12)", marginBottom: 12 }}>
          <Animated.View style={[{ height: 2, borderRadius: 1, backgroundColor: "#E8A838" }, progressStyle]} />
        </View>
        <Text
          style={{
            fontFamily: "HankenGrotesk_400Regular",
            fontSize: 12,
            color: "rgba(255,255,255,0.5)",
            textAlign: "center",
          }}
        >
          {thought.seconds} sec · tap for next
        </Text>
      </View>
    </TouchableOpacity>
  );
}
