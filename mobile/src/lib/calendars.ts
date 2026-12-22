import * as Calendar from "expo-calendar";
import type { Habit } from "./habits-storage";
import { logger } from "./logger";

/** The writable calendar belonging to the chosen account, if the phone has one. */
export function pickCalendar(
  calendars: Calendar.Calendar[],
  account: "apple" | "google"
): Calendar.Calendar | undefined {
  const pattern = account === "google" ? /google|gmail/i : /icloud/i;
  return calendars.find(
    (c) => c.allowsModifications && pattern.test(`${c.source?.type ?? ""} ${c.source?.name ?? ""}`)
  );
}

function eventDetails(habit: Habit) {
  const [h, m] = habit.scheduledTime.split(":").map(Number);
  const startDate = new Date();
  startDate.setHours(h, m, 0, 0);
  return {
    title: `${habit.emoji} ${habit.name}`,
    notes: `Zen Focus habit – ${habit.duration} min daily session`,
    startDate,
    endDate: new Date(startDate.getTime() + habit.duration * 60000),
    recurrenceRule: { frequency: Calendar.Frequency.DAILY },
    alarms: [{ relativeOffset: -habit.nudgeBefore }],
  };
}

export async function removeHabitEvent(eventId?: string): Promise<void> {
  if (!eventId) return;
  try {
    await Calendar.deleteEventAsync(eventId, { futureEvents: true });
  } catch (err) {
    logger.warn("calendars", "could not remove event", err);
  }
}

/**
 * Makes the calendar match a new or edited habit. Returns the event's id, or an
 * error to show if it couldn't be added.
 */
export async function syncHabitEvent(
  before: Habit | undefined,
  after: Habit
): Promise<{ eventId?: string; error?: string }> {
  const account = after.calendarSync;
  const existing = before?.calendarEventId;
  if (!account || account === "none" || account !== before?.calendarSync) await removeHabitEvent(existing);
  if (!account || account === "none") return {};

  if (existing && account === before?.calendarSync) {
    try {
      await Calendar.updateEventAsync(existing, eventDetails(after), { futureEvents: true });
      return { eventId: existing };
    } catch (err) {
      logger.warn("calendars", "event is gone, adding it again", err);
    }
  }

  const name = account === "google" ? "Google" : "Apple (iCloud)";
  try {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    if (status !== "granted") return { error: "Zen Focus needs calendar permission to add this habit." };
    const calendar = pickCalendar(await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT), account);
    if (!calendar) return { error: `There's no ${name} calendar on this phone that Zen Focus can add to.` };
    return { eventId: await Calendar.createEventAsync(calendar.id, eventDetails(after)) };
  } catch (err) {
    logger.error("calendars", "could not add event", err);
    return { error: `The habit couldn't be added to your ${name} calendar.` };
  }
}
