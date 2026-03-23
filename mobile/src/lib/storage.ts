import AsyncStorage from "@react-native-async-storage/async-storage";

export const storage = {
  get: async <T>(key: string): Promise<T | null> => {
    try {
      const raw = await AsyncStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  set: async <T>(key: string, value: T): Promise<void> => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {}
  },

  remove: async (key: string): Promise<void> => {
    try {
      await AsyncStorage.removeItem(key);
    } catch {}
  },
};

export const STORAGE_KEYS = {
  DISCIPLINE: "zen_discipline",
  ONBOARDING_DONE: "zen_onboarding_done",
  PROFILE: "zen_profile",
  HABITS: "zen_habits_v1",
  HABITS_HISTORY: "zen_habits_history_v1",
  COACH_HISTORY: "zen_coach_history",
};
