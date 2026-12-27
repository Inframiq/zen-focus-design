jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

// An in-memory scheduler that enforces the same trigger rules as the real one:
// a trigger needs a type, and Android has no "calendar" trigger.
jest.mock("expo-notifications", () => {
  let scheduled = [];
  return {
    SchedulableTriggerInputTypes: {
      CALENDAR: "calendar", DAILY: "daily", DATE: "date", TIME_INTERVAL: "timeInterval",
    },
    AndroidImportance: { HIGH: 4, MAX: 5 },
    setNotificationChannelAsync: async () => null,
    setNotificationHandler: () => {},
    scheduleNotificationAsync: async ({ identifier, content, trigger }) => {
      if (trigger && !trigger.type) throw new TypeError("trigger needs a type");
      if (trigger?.type === "calendar") throw new Error("calendar triggers don't exist on Android");
      const id = identifier ?? `auto-${Math.random()}`;
      scheduled = [...scheduled.filter((n) => n.identifier !== id), { identifier: id, content, trigger }];
      return id;
    },
    getAllScheduledNotificationsAsync: async () => scheduled,
    cancelScheduledNotificationAsync: async (id) => {
      scheduled = scheduled.filter((n) => n.identifier !== id);
    },
    cancelAllScheduledNotificationsAsync: async () => { scheduled = []; },
    getPresentedNotificationsAsync: async () => [],
    dismissNotificationAsync: async () => {},
    dismissAllNotificationsAsync: async () => {},
  };
});

// Enforces the documented 2048-byte limit and key characters.
jest.mock("expo-secure-store", () => {
  const items = new Map();
  return {
    AFTER_FIRST_UNLOCK: 0,
    getItemAsync: async (k) => items.get(k) ?? null,
    setItemAsync: async (k, v) => {
      if (!/^[\w.-]+$/.test(k)) throw new Error("invalid key");
      if (Buffer.byteLength(v) > 2048) throw new Error("value too large");
      items.set(k, v);
    },
    deleteItemAsync: async (k) => void items.delete(k),
    __size: () => items.size,
  };
});
