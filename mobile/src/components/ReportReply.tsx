import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { logger } from "@/lib/logger";

const REASONS = [
  { id: "offensive", label: "Offensive" },
  { id: "harmful", label: "Harmful or unsafe" },
  { id: "other", label: "Something else" },
] as const;

type Step = "closed" | "choosing" | "sending" | "sent" | "failed";

const text = { fontFamily: "HankenGrotesk_400Regular", fontSize: 12, color: "#6D6B80" } as const;

/** Lets people report an AI reply without leaving the app. Google Play requires it. */
export default function ReportReply({ content, source }: { content: string; source: "coach" | "unlock" }) {
  const { session } = useAuth();
  const [step, setStep] = useState<Step>("closed");

  const send = async (reason: (typeof REASONS)[number]["id"]) => {
    if (!session?.access_token) return setStep("failed");
    setStep("sending");
    try {
      const res = await apiFetch("/ai/report", session.access_token, {
        method: "POST",
        timeoutMs: 20_000,
        body: JSON.stringify({ source, reason, content: content.slice(0, 4000) }),
      });
      setStep(res.ok ? "sent" : "failed");
    } catch (err) {
      logger.warn("ReportReply", "report not sent", err);
      setStep("failed");
    }
  };

  if (step === "sending") return <Text style={{ ...text, paddingVertical: 10 }}>Sending…</Text>;
  if (step === "sent") {
    return <Text style={{ ...text, paddingVertical: 10 }}>Thank you. We&apos;ll review this reply.</Text>;
  }
  if (step !== "choosing") {
    return (
      <TouchableOpacity
        onPress={() => setStep("choosing")}
        accessibilityRole="button"
        accessibilityLabel="Report this reply"
        hitSlop={{ left: 8, right: 8 }}
        style={{ alignSelf: "flex-start", paddingVertical: 10 }}
      >
        <Text style={text}>{step === "failed" ? "The report couldn't be sent. Try again" : "Report"}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <View style={{ paddingVertical: 10 }}>
      <Text style={{ ...text, marginBottom: 8 }}>What&apos;s wrong with this reply?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[...REASONS, { id: null, label: "Cancel" }].map((r) => (
          <TouchableOpacity
            key={r.label}
            onPress={() => (r.id ? send(r.id) : setStep("closed"))}
            accessibilityRole="button"
            style={{
              borderRadius: 16, paddingHorizontal: 12, paddingVertical: 9,
              borderWidth: 1, borderColor: r.id ? "#B9AFA3" : "transparent",
            }}
          >
            <Text style={{ ...text, color: r.id ? "#171534" : "#6D6B80" }}>{r.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
