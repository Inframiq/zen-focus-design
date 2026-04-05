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
import { storage, STORAGE_KEYS } from "@/lib/storage";
import {
  registerForPushNotifications,
  registerNotificationCategories,
} from "@/lib/notifications";
import { registerBackgroundTask } from "@/lib/background-tasks";
import { validateEnv } from "@/lib/env";
import AppStateGuard from "@/components/AppStateGuard";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// Validate required environment variables as early as possible.
// Throws in development (visible in the Expo error overlay).
// Logs a console error in production (captured by crash reporting).
validateEnv();

SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;
    const inAuthGroup = segments[0] === "(auth)";
    const inOnboarding = segments[0] === "onboarding";
    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (session && inAuthGroup) {
      // Check if onboarding is complete
      storage.get<boolean>(STORAGE_KEYS.ONBOARDING_DONE).then((done) => {
        if (!done) router.replace("/onboarding");
        else router.replace("/(tabs)");
      });
    } else if (session && !inAuthGroup && !inOnboarding) {
      // Already logged in — check onboarding once
      storage.get<boolean>(STORAGE_KEYS.ONBOARDING_DONE).then((done) => {
        if (!done) router.replace("/onboarding");
      });
    }
  }, [session, loading, segments]);

  // Handle notification taps → navigate to /lock
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data;
        if (data?.url === "/lock" || data?.type === "LOCK_ACTIVE") {
          router.push("/lock");
        }
      }
    );
    return () => sub.remove();
  }, []);

  return (
    <>
      <AppStateGuard />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="lock" options={{ presentation: "modal" }} />
        <Stack.Screen
          name="reflection"
          options={{ presentation: "fullScreenModal" }}
        />
        <Stack.Screen
          name="monk-gate"
          options={{ presentation: "fullScreenModal" }}
        />
        <Stack.Screen
          name="onboarding"
          options={{ presentation: "fullScreenModal" }}
        />
        <Stack.Screen name="account" />
        <Stack.Screen name="(auth)/forgot-password" />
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
