import React from "react";
import { Modal, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { openPrivacyPolicy } from "@/lib/legal";

const POINTS: { icon: React.ComponentProps<typeof Feather>["name"]; title: string; text: string }[] = [
  {
    icon: "lock",
    title: "To block apps you lock",
    text: "Zen Monk sees which app is on your screen, and covers it if you've locked it. During a lock it also notices taps on your home screen, so a locked app is covered straight away.",
  },
  {
    icon: "bar-chart-2",
    title: "To count social app opens",
    text: "Zen Monk counts how many times a day you open social media apps, even when no lock is on and Zen Monk is closed. The daily number is sent to our server and saved in your account.",
  },
  {
    icon: "eye-off",
    title: "What it doesn't do",
    text: "It doesn't read messages, passwords or anything else inside your apps. It never shares this data with advertisers.",
  },
];

interface Props {
  visible: boolean;
  onAgree: () => void;
  onDecline: () => void;
}

/**
 * The disclosure Google Play requires before asking for Accessibility access. It must
 * stay on its own, say everything the service does, and need a tap to agree. If the
 * service starts doing something else, change this, the privacy policy and store/.
 */
export default function AccessibilityConsent({ visible, onAgree, onDecline }: Props) {
  const button = { borderRadius: 18, paddingVertical: 16, alignItems: "center" } as const;
  const label = { fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15 } as const;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onDecline}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F8F6F3" }}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 32 }}>
          <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 28, color: "#171534", marginBottom: 12 }}>
            Allow Accessibility access?
          </Text>
          <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 15, color: "#6D6B80", lineHeight: 23, marginBottom: 28 }}>
            Zen Monk uses Android&apos;s AccessibilityService API to collect which apps you open. It uses this only for the
            following.
          </Text>
          {POINTS.map((point) => (
            <View key={point.title} style={{ flexDirection: "row", gap: 14, marginBottom: 24 }}>
              <Feather name={point.icon} size={20} color="#221B6B" style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "HankenGrotesk_600SemiBold", fontSize: 15, color: "#171534", marginBottom: 4 }}>
                  {point.title}
                </Text>
                <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: "#6D6B80", lineHeight: 21 }}>
                  {point.text}
                </Text>
              </View>
            </View>
          ))}
          <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 14, color: "#6D6B80", lineHeight: 21 }}>
            If you decline, everything except app blocking and this count still works. You can turn access off at any time
            in Android&apos;s settings.
          </Text>
          <TouchableOpacity onPress={openPrivacyPolicy} accessibilityRole="link" style={{ paddingVertical: 14 }}>
            <Text style={{ fontFamily: "HankenGrotesk_500Medium", fontSize: 14, color: "#221B6B", textDecorationLine: "underline" }}>
              Privacy policy
            </Text>
          </TouchableOpacity>
        </ScrollView>
        <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16, gap: 10 }}>
          <TouchableOpacity onPress={onAgree} accessibilityRole="button" activeOpacity={0.85} style={{ ...button, backgroundColor: "#221B6B" }}>
            <Text style={{ ...label, color: "#F5F0E8" }}>I agree</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onDecline} accessibilityRole="button" activeOpacity={0.8} style={{ ...button, backgroundColor: "#EAE3DA" }}>
            <Text style={{ ...label, color: "#171534" }}>No thanks</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
