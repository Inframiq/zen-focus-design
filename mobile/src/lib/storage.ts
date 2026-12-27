import AsyncStorage from "@react-native-async-storage/async-storage";
import { logger } from "./logger";

export const storage = {
  get: async <T>(key: string): Promise<T | null> => {
    try {
      const raw = await AsyncStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch (err) {
      logger.error("storage", `get("${key}") failed`, err);
      return null;
    }
  },

  set: async <T>(key: string, value: T): Promise<void> => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      logger.error("storage", `set("${key}") failed`, err);
    }
  },

  remove: async (key: string): Promise<void> => {
    try {
      await AsyncStorage.removeItem(key);
    } catch (err) {
      logger.error("storage", `remove("${key}") failed`, err);
    }
  },
};

// Every key must start with "zen_": clearLocalData() finds them by that prefix.
export const STORAGE_KEYS = {
  DISCIPLINE: "zen_discipline",
  ONBOARDING_DONE: "zen_onboarding_done",
  PROFILE: "zen_profile",
  HABITS: "zen_habits_v1",
  HABITS_HISTORY: "zen_habits_history_v1",
  COACH_HISTORY: "zen_coach_history",
  LADDER_PROGRESS: "zen_ladder_progress",
  FOCUS_MINUTES_TODAY: "zen_focus_minutes_today",
  FOCUS_TIMER: "zen_focus_timer",
  PENDING_SESSIONS: "zen_pending_sessions",
  HOME_STATS: "zen_home_stats",
  HAD_ACTIVE_LOCK: "zen_had_active_lock",
  REMINDER_PREFS: "zen_reminder_prefs",
  REFLECTIONS: "zen_reflections",
  SCREEN_GUARD: "zen_screen_guard",
  DATA_OWNER: "zen_data_owner",
};
