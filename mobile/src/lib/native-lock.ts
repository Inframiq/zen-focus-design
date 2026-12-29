/**
 * Bridge to native AccessibilityServiceModule (Android) and
 * FamilyControlsModule (iOS).
 *
 * Gracefully no-ops on platforms where the module isn't available
 * (e.g., web/simulator without native build).
 */
import { NativeModules, Platform } from "react-native";

const { AccessibilityServiceModule, FamilyControlsModule } = NativeModules;

/**
 * Whether this build can really block apps. iOS needs Family Controls app
 * extensions and Apple's entitlement, which aren't set up yet.
 */
export function isAppBlockingSupported(): boolean {
  if (Platform.OS === "web") return true; // dev-only target: lets the lock UI be tested
  return Platform.OS === "android" && !!AccessibilityServiceModule;
}

// ── Android ──────────────────────────────────────────────────────────────────

/** Whether the user agreed to it in the app and turned the service on in settings. */
export async function isAccessibilityEnabled(): Promise<boolean> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return true;
  return AccessibilityServiceModule.isAccessibilityEnabled();
}

/**
 * Records the user's answer to AccessibilityConsent. Until it's yes, the service ignores
 * everything, even if it's turned on in settings.
 */
export async function setAccessibilityConsent(agreed: boolean): Promise<void> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return;
  await AccessibilityServiceModule.setAccessibilityConsent(agreed);
}

/** Whether the service is on in settings, agreed to or not. */
export async function isAccessibilityServiceOn(): Promise<boolean> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return true;
  return AccessibilityServiceModule.isAccessibilityServiceOn();
}

export async function openAccessibilitySettings(): Promise<void> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return;
  await AccessibilityServiceModule.openAccessibilitySettings();
}

/** Lets the gate cover a locked app as it opens. Without it the first opening can show for seconds. */
export async function hasUsageAccess(): Promise<boolean> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return true;
  return AccessibilityServiceModule.hasUsageAccess();
}

export async function openUsageAccessSettings(): Promise<void> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return;
  await AccessibilityServiceModule.openUsageAccessSettings();
}

export interface InstalledApp {
  id: string;
  icon: string | null; // data URI
}

/** The social apps on this phone, or null where the phone can't be asked. */
export async function getInstalledSocialApps(): Promise<InstalledApp[] | null> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return null;
  return AccessibilityServiceModule.getInstalledSocialApps();
}

/** Makes a scheduled notification fire on time, like an alarm clock's. iOS always does. */
export async function ringLikeAlarmClock(notificationId: string, at: number): Promise<void> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return;
  await AccessibilityServiceModule.setAlarmClock(notificationId, at);
}

// ── Shared (Android + iOS) ────────────────────────────────────────────────────

/**
 * Activates native app blocking.
 * Android: writes to SharedPreferences read by AccessibilityService.
 * iOS: applies ManagedSettings shield + starts DeviceActivity monitoring.
 */
export async function activateNativeLock(
  apps: string[],
  endsAt: string
): Promise<void> {
  const endsAtMs = new Date(endsAt).getTime();

  if (Platform.OS === "android" && AccessibilityServiceModule) {
    await AccessibilityServiceModule.setActiveLock(apps, endsAtMs);
  }

  if (Platform.OS === "ios" && FamilyControlsModule) {
    await FamilyControlsModule.lockApps(apps);
    await FamilyControlsModule.startMonitoring(endsAt);
  }
}

/**
 * Deactivates native app blocking.
 */
export async function deactivateNativeLock(): Promise<void> {
  if (Platform.OS === "android" && AccessibilityServiceModule) {
    await AccessibilityServiceModule.clearLock();
  }

  if (Platform.OS === "ios" && FamilyControlsModule) {
    await FamilyControlsModule.clearLock();
    await FamilyControlsModule.stopMonitoring();
  }
}

// ── Distraction Count ─────────────────────────────────────────────────────────

/**
 * Get the number of social media app opens today.
 * Android: counted by AccessibilityService on every foreground switch (no lock needed).
 * iOS: counted by ShieldActionExtension each time user hits a shield (lock required).
 */
export async function getDistractionCount(): Promise<number> {
  try {
    if (Platform.OS === "android" && AccessibilityServiceModule) {
      return await AccessibilityServiceModule.getDistractionCount();
    }
    if (Platform.OS === "ios" && FamilyControlsModule) {
      return await FamilyControlsModule.getDistractionCount();
    }
  } catch {}
  return 0;
}

export async function resetDistractionCount(): Promise<void> {
  try {
    if (Platform.OS === "android" && AccessibilityServiceModule) {
      await AccessibilityServiceModule.resetDistractionCount();
    }
    if (Platform.OS === "ios" && FamilyControlsModule) {
      await FamilyControlsModule.resetDistractionCount();
    }
  } catch {}
}

// ── iOS Authorization ─────────────────────────────────────────────────────────

export async function requestFamilyControlsAuth(): Promise<boolean> {
  if (Platform.OS !== "ios") return true;
  if (!FamilyControlsModule) return false;
  try {
    await FamilyControlsModule.requestAuthorization();
    return true;
  } catch {
    return false;
  }
}

export async function getFamilyControlsStatus(): Promise<
  "approved" | "denied" | "notDetermined" | "unknown"
> {
  if (Platform.OS !== "ios") return "approved";
  if (!FamilyControlsModule) return "unknown";
  return FamilyControlsModule.getAuthorizationStatus();
}
