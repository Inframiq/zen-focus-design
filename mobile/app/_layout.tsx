import "../src/global.css";
import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import {
  useFonts,
  DMSerifDisplay_400Regular,
} from "@expo-google-fonts/dm-serif-display";
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
} from "@expo-google-fonts/dm-sans";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { DisciplineProvider } from "@/lib/discipline-context";
import { registerForPushNotifications, registerNotificationCategories } from "@/lib/notifications";
import { registerBackgroundTask } from "@/lib/background-tasks";
import AppStateGuard from "@/components/AppStateGuard";
import { GestureHandlerRootView } from "react-native-gesture-handler";

SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;
    const inAuthGroup = segments[0] === "(auth)";
    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (session && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [session, loading, segments]);

  // Handle notification taps → navigate to /lock
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data;
      if (data?.url === "/lock" || data?.type === "LOCK_ACTIVE") {
        router.push("/lock");
      }
    });
    return () => sub.remove();
  }, []);

  return (
    <>
      <AppStateGuard />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="lock" options={{ presentation: "modal" }} />
        <Stack.Screen name="reflection" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="monk-gate" options={{ presentation: "fullScreenModal" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    DMSerifDisplay_400Regular,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
      registerForPushNotifications();
      registerNotificationCategories();
      registerBackgroundTask();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <DisciplineProvider>
          <RootLayoutNav />
        </DisciplineProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
