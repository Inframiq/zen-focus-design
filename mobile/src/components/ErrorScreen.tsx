import React, { useEffect } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import type { ErrorBoundaryProps } from "expo-router";
import { logger } from "@/lib/logger";

/** Shown instead of a crash when a screen fails to draw. Uses system fonts: ours may not be loaded. */
export default function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    logger.error("screen", "a screen failed to draw", error);
    SplashScreen.hideAsync();
  }, [error]);
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 32, backgroundColor: "#F8F6F3" }}>
      <Text style={{ fontSize: 24, color: "#171534", marginBottom: 8 }}>Something went wrong</Text>
      <Text style={{ fontSize: 15, lineHeight: 22, color: "#6D6B80", marginBottom: 24 }}>
        Your data is safe. Try again, and if this keeps happening, close Zen Monk and open it again.
      </Text>
      <TouchableOpacity
        onPress={retry}
        accessibilityRole="button"
        style={{ borderRadius: 18, paddingVertical: 16, alignItems: "center", backgroundColor: "#221B6B" }}
      >
        <Text style={{ fontSize: 15, fontWeight: "600", color: "#F5F0E8" }}>Try again</Text>
      </TouchableOpacity>
    </View>
  );
}
