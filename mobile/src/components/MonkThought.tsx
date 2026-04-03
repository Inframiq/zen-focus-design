import React, { useState, useCallback, useRef } from "react";
import { View, Text, TouchableOpacity, GestureResponderEvent } from "react-native";

const THOUGHTS = [
  { quote: "Where attention goes, life follows.", author: "Ancient Proverb", read: "15 sec" },
  { quote: "One hour of deep focus is worth five hours of scattered effort.", author: "Cal Newport", read: "20 sec" },
  { quote: "Distraction is the enemy of vision.", author: "T.D. Jakes", read: "15 sec" },
  { quote: "Your attention is your most precious resource. Guard it.", author: "Unknown", read: "15 sec" },
  { quote: "The successful warrior is the average man with laser-like focus.", author: "Bruce Lee", read: "20 sec" },
  { quote: "Do one thing at a time, and while doing it put your whole soul into it.", author: "Swami Vivekananda", read: "25 sec" },
  { quote: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln", read: "25 sec" },
  { quote: "We don't rise to the level of our goals. We fall to the level of our systems.", author: "James Clear", read: "25 sec" },
  { quote: "We are what we repeatedly do. Excellence is not an act but a habit.", author: "Aristotle", read: "25 sec" },
  { quote: "Every action you take is a vote for the person you wish to become.", author: "James Clear", read: "20 sec" },
  { quote: "The mind is everything. What you think, you become.", author: "Buddha", read: "15 sec" },
  { quote: "The quieter you become, the more you can hear.", author: "Ram Dass", read: "15 sec" },
  { quote: "Deep work is the superpower of the 21st century.", author: "Cal Newport", read: "15 sec" },
  { quote: "What you protect is what you become.", author: "Unknown", read: "10 sec" },
  { quote: "Done is better than perfect.", author: "Sheryl Sandberg", read: "10 sec" },
  { quote: "Win the morning, win the day.", author: "Tim Ferriss", read: "10 sec" },
  { quote: "The obstacle is the way.", author: "Marcus Aurelius", read: "10 sec" },
  { quote: "Progress, not perfection.", author: "Unknown", read: "10 sec" },
  { quote: "Master your mind or it will master you.", author: "Unknown", read: "15 sec" },
  { quote: "Silence your mind. Sharpen your focus. Execute.", author: "Unknown", read: "15 sec" },
];

export default function MonkThought() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * THOUGHTS.length));
  const touchStartX = useRef<number | null>(null);
  const thought = THOUGHTS[index];

  const next = useCallback(() => {
    setIndex((i) => (i + 1) % THOUGHTS.length);
  }, []);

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

        {/* Label row */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <Text
            style={{
              fontFamily: "DMSans_500Medium",
              fontSize: 10,
              color: "rgba(255,255,255,0.4)",
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            — Monk Thought
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.25)", fontSize: 11 }}>↺</Text>
        </View>

        {/* Big quote mark */}
        <Text
          style={{
            position: "absolute",
            top: 32,
            right: 24,
            fontFamily: "DMSerifDisplay_400Regular",
            fontSize: 80,
            color: "rgba(232,168,56,0.18)",
            lineHeight: 80,
          }}
        >
          "
        </Text>

        {/* Quote */}
        <Text
          style={{
            fontFamily: "DMSerifDisplay_400Regular",
            fontSize: 22,
            color: "#FFFFFF",
            lineHeight: 32,
            marginBottom: 12,
          }}
        >
          {thought.quote}
        </Text>

        <Text
          style={{
            fontFamily: "DMSans_400Regular",
            fontSize: 12,
            color: "rgba(255,255,255,0.4)",
            marginBottom: 20,
          }}
        >
          — {thought.author}
        </Text>

        {/* Bottom rule */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.1)" }} />
          <Text
            style={{
              fontFamily: "DMSans_400Regular",
              fontSize: 10,
              color: "rgba(255,255,255,0.3)",
              letterSpacing: 1,
              textTransform: "uppercase",
            }}
          >
            ~{thought.read} · tap for next
          </Text>
          <View style={{ flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.1)" }} />
        </View>
      </View>
    </TouchableOpacity>
  );
}
