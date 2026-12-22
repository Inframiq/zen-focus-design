import * as Calendar from "expo-calendar";
import { pickCalendar, removeHabitEvent, syncHabitEvent } from "../calendars";

jest.mock("expo-calendar", () => {
  const events = new Map<string, any>();
  let n = 0;
  return {
    __events: events,
    EntityTypes: { EVENT: "event" },
    Frequency: { DAILY: "daily" },
    requestCalendarPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
    getCalendarsAsync: async () => [
      { id: "g", allowsModifications: true, source: { type: "com.google", name: "me@gmail.com" } },
      { id: "i", allowsModifications: true, source: { type: "caldav", name: "iCloud" } },
    ],
    createEventAsync: async (calendarId: string, e: any) => {
      events.set(`e${++n}`, { calendarId, ...e });
      return `e${n}`;
    },
    updateEventAsync: async (id: string, e: any) => {
      if (!events.has(id)) throw new Error("not found");
      events.set(id, { ...events.get(id), ...e });
    },
    deleteEventAsync: async (id: string) => void events.delete(id),
  };
});
const events: Map<string, any> = (Calendar as any).__events;

const cal = (id: string, source: object, allowsModifications = true) => ({ id, allowsModifications, source }) as any;
const google = cal("g", { type: "com.google", name: "me@gmail.com" });
const googleIos = cal("gi", { type: "caldav", name: "Gmail" });
const icloud = cal("i", { type: "caldav", name: "iCloud" });
const readOnly = cal("ro", { type: "com.google", name: "Holidays" }, false);

const habit = (over = {}) =>
  ({ id: "a", name: "Read", emoji: "📚", scheduledTime: "08:00", nudgeBefore: 10, duration: 20, ...over }) as any;

beforeEach(() => events.clear());

test("each choice goes to that account's calendar", () => {
  expect(pickCalendar([icloud, google], "google")?.id).toBe("g");
  expect(pickCalendar([icloud, googleIos], "google")?.id).toBe("gi");
  expect(pickCalendar([googleIos, icloud], "apple")?.id).toBe("i");
});

test("no matching account means no calendar, not a random one", () => {
  expect(pickCalendar([icloud], "google")).toBeUndefined();
  expect(pickCalendar([readOnly], "google")).toBeUndefined();
});

test("turning sync off removes the event", async () => {
  const before = habit({ calendarSync: "google" });
  before.calendarEventId = (await syncHabitEvent(undefined, before)).eventId;
  expect(events.size).toBe(1);
  expect(await syncHabitEvent(before, habit())).toEqual({});
  expect(events.size).toBe(0);
});

test("switching accounts moves the event", async () => {
  const before = habit({ calendarSync: "google" });
  before.calendarEventId = (await syncHabitEvent(undefined, before)).eventId;
  await syncHabitEvent(before, { ...before, calendarSync: "apple" });
  expect([...events.values()].map((e) => e.calendarId)).toEqual(["i"]);
});

test("an edit updates the event, or recreates it if it was deleted", async () => {
  const before = habit({ calendarSync: "google" });
  before.calendarEventId = (await syncHabitEvent(undefined, before)).eventId;
  const edited = { ...before, name: "Write" };
  expect((await syncHabitEvent(before, edited)).eventId).toBe(before.calendarEventId);
  await removeHabitEvent(before.calendarEventId);
  await syncHabitEvent(before, edited);
  expect([...events.values()].map((e) => e.title)).toEqual(["📚 Write"]);
});

test("a refused permission is reported", async () => {
  (Calendar.requestCalendarPermissionsAsync as jest.Mock).mockResolvedValueOnce({ status: "denied" });
  expect((await syncHabitEvent(undefined, habit({ calendarSync: "google" }))).error).toMatch(/permission/i);
});
