/**
 * AsyncStorage-backed signal for triggering an auto-start focus session.
 * Using AsyncStorage (instead of a module variable) survives Fast Refresh
 * and JS context re-initializations in Expo dev mode.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "@zen_focus_autostart";

export interface FocusAutostart {
  duration: number; // seconds
  title: string;
}

export async function triggerFocusAutostart(payload: FocusAutostart) {
  await AsyncStorage.setItem(KEY, JSON.stringify(payload));
}

/** Returns the autostart payload (and clears the signal) if one was requested. */
export async function consumeFocusAutostart(): Promise<FocusAutostart | null> {
  const val = await AsyncStorage.getItem(KEY);
  if (!val) return null;
  await AsyncStorage.removeItem(KEY);
  try {
    return JSON.parse(val) as FocusAutostart;
  } catch {
    return null;
  }
}
