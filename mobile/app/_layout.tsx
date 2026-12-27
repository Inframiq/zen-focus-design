import "../src/global.css";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import {
  useFonts,
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
} from "@expo-google-fonts/hanken-grotesk";
import { Marcellus_400Regular } from "@expo-google-fonts/marcellus";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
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
import LaunchCover from "@/components/LaunchCover";
import ProfileSync from "@/components/ProfileSync";
import { FocusLockProvider } from "@/hooks/use-focus-lock";
import { apiFetch } from "@/lib/api";
import { openTab, type TabName } from "@/lib/tab-focus";
import { shouldSkipLogin } from "@/lib/skip-login";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// Validate required environment variables as early as possible.
// Throws in development (visible in the Expo error overlay).
// Logs a console error in production (captured by crash reporting).
validateEnv();

SplashScreen.preventAutoHideAsync();

/** Asks the server if this phone doesn't know, so a new phone doesn't repeat onboarding. */
async function isOnboarded(token: string): Promise<boolean> {
  if (await storage.get<boolean>(STORAGE_KEYS.ONBOARDING_DONE)) return true;
  try {
    const res = await apiFetch("/users/me", token);
    if (!res.ok || !(await res.json()).onboarding_complete) return false;
    await storage.set(STORAGE_KEYS.ONBOARDING_DONE, true);
    return true;
  } catch {
    return false;
  }
}

// Notifications don't exist on the dev-only web target
const useLastResponse = Platform.OS === "web" ? () => null : Notifications.useLastNotificationResponse;

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  const token = session?.access_token;
  const area: string | undefined = segments[0];
  const needsOnboardingCheck = area === "(auth)" || area === "(tabs)" || !area;

  useEffect(() => {
    if (loading) return;
    const inAuthGroup = area === "(auth)";
    if (!token) {
      if (shouldSkipLogin()) {
        if (inAuthGroup) router.replace("/(tabs)");
        return;
      }
      if (!inAuthGroup) router.replace("/(auth)/login");
      return;
    }
    if (!needsOnboardingCheck) return;

    let cancelled = false;
    isOnboarded(token).then((done) => {
      if (cancelled) return;
      if (!done) router.replace("/onboarding");
      else if (inAuthGroup) router.replace("/(tabs)");
    });
    return () => {
      cancelled = true;
    };
  }, [token, loading, area, needsOnboardingCheck, router]);

  // Keep the splash up until the first screen is the right one, so Home doesn't flash before sign-in.
  // Android holds its splash only once per process, and the lock service keeps the process alive,
  // so when the app is opened again LaunchCover does it.
  const settled = !loading && (token ? area !== "(auth)" : shouldSkipLogin() || area === "(auth)");
  useEffect(() => {
    if (settled) SplashScreen.hideAsync();
  }, [settled]);
  const [launched, setLaunched] = useState(false);
  if (settled && !launched) setLaunched(true);

  // Notification taps → the screen they're about, including a tap that started the app
  const tap = useLastResponse();
  const handledTap = useRef<string | null>(null);
  const canOpen = settled && !!token && area !== "onboarding";
  useEffect(() => {
    if (!tap || !canOpen) return;
    const key = `${tap.notification.request.identifier} ${tap.notification.date}`;
    if (handledTap.current === key) return;
    handledTap.current = key;
    if (tap.actionIdentifier === "KEEP") return; // "Keep it locked" needs no screen
    const data = tap.notification.request.content.data;
    const toTab = (tab: TabName) => {
      openTab(tab);
      router.navigate("/(tabs)");
    };
    if (data?.url === "/lock" || data?.type === "LOCK_ACTIVE") router.push("/lock");
    else if (data?.url === "/reflection") router.push("/reflection");
    else if (data?.url === "/focus") toTab("focus");
    else if (data?.type === "habit_nudge") toTab("habits");
  }, [tap, canOpen, router]);

  return (
    <>
      {/* Every screen is light, even when the phone is in dark mode */}
      <StatusBar style="dark" />
      <AppStateGuard />
      <ProfileSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F8F6F3" } }}>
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
      </Stack>
      {!launched && <LaunchCover />}
    </>
  );
}

export default function RootLayout() {
  const [loaded, fontError] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
    Marcellus_400Regular,
  });

  const fontsLoaded = loaded || !!fontError; // system fonts beat a splash screen that never ends

  useEffect(() => {
    if (fontsLoaded) {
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
          <FocusLockProvider>
            <RootLayoutNav />
          </FocusLockProvider>
        </DisciplineProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
