/**
 * Bridge to native AccessibilityServiceModule (Android) and
 * FamilyControlsModule (iOS).
 *
 * Gracefully no-ops on platforms where the module isn't available
 * (e.g., web/simulator without native build).
 */
import { NativeModules, Platform } from "react-native";

const { AccessibilityServiceModule, FamilyControlsModule } = NativeModules;

// ── Android ──────────────────────────────────────────────────────────────────

export async function isAccessibilityEnabled(): Promise<boolean> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return true;
  return AccessibilityServiceModule.isAccessibilityEnabled();
}

export async function openAccessibilitySettings(): Promise<void> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return;
  await AccessibilityServiceModule.openAccessibilitySettings();
}

export async function canDrawOverlays(): Promise<boolean> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return true;
  return AccessibilityServiceModule.canDrawOverlays();
}

export async function openOverlaySettings(): Promise<void> {
  if (Platform.OS !== "android" || !AccessibilityServiceModule) return;
  await AccessibilityServiceModule.openOverlaySettings();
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

// ── iOS Authorization ─────────────────────────────────────────────────────────

export async function requestFamilyControlsAuth(): Promise<boolean> {
  if (Platform.OS !== "ios" || !FamilyControlsModule) return true;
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
  if (Platform.OS !== "ios" || !FamilyControlsModule) return "approved";
  return FamilyControlsModule.getAuthorizationStatus();
}
