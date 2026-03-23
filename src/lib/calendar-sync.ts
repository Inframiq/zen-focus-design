export type CalendarProvider = "none" | "apple" | "google";

// ─── Shared helpers ───────────────────────────────────────────────────────────

function pad(n: number) { return String(n).padStart(2, "0"); }

function floatingDT(hhmm: string, offsetMins = 0): string {
  const now = new Date();
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + offsetMins;
  const endH = Math.floor(total / 60) % 24;
  const endM = total % 60;
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}T${pad(endH)}${pad(endM)}00`;
}

function localDateTime(hhmm: string, offsetMins = 0): Date {
  const now = new Date();
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + offsetMins;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(total / 60) % 24, total % 60, 0);
}

function downloadICS(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function safeFilename(name: string) {
  return name.replace(/[^a-z0-9]/gi, "-").toLowerCase();
}

// ─── Apple Calendar (ICS) ────────────────────────────────────────────────────

function buildICS(lines: string[]) { return lines.join("\r\n"); }

export function addToAppleCalendar(uid: string, name: string, emoji: string, scheduledTime: string, duration: number, nudgeBefore: number) {
  const summary = `${emoji} ${name}`.replace(/[\\,;]/g, "\\$&");
  downloadICS(buildICS([
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ZenFocus//Habit Tracker//EN",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`, `DTSTART:${floatingDT(scheduledTime)}`, `DTEND:${floatingDT(scheduledTime, duration)}`,
    "RRULE:FREQ=DAILY", `SUMMARY:${summary}`, `DESCRIPTION:Zen Focus habit – ${duration} min daily session`,
    "BEGIN:VALARM", `TRIGGER:-PT${nudgeBefore}M`, "ACTION:DISPLAY", `DESCRIPTION:Time to start: ${name}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ]), `${safeFilename(name)}.ics`);
}

export function removeFromAppleCalendar(uid: string, name: string, scheduledTime: string, duration: number) {
  downloadICS(buildICS([
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ZenFocus//Habit Tracker//EN",
    "CALSCALE:GREGORIAN", "METHOD:CANCEL",
    "BEGIN:VEVENT",
    `UID:${uid}`, `DTSTART:${floatingDT(scheduledTime)}`, `DTEND:${floatingDT(scheduledTime, duration)}`,
    "RRULE:FREQ=DAILY", `SUMMARY:${name.replace(/[\\,;]/g, "\\$&")}`, "STATUS:CANCELLED", "SEQUENCE:1",
    "END:VEVENT", "END:VCALENDAR",
  ]), `cancel-${safeFilename(name)}.ics`);
}

export function updateAppleCalendarEvent(uid: string, name: string, emoji: string, scheduledTime: string, duration: number, nudgeBefore: number) {
  const summary = `${emoji} ${name}`.replace(/[\\,;]/g, "\\$&");
  downloadICS(buildICS([
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ZenFocus//Habit Tracker//EN",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`, `DTSTART:${floatingDT(scheduledTime)}`, `DTEND:${floatingDT(scheduledTime, duration)}`,
    "RRULE:FREQ=DAILY", `SUMMARY:${summary}`, `DESCRIPTION:Zen Focus habit – ${duration} min daily session`, "SEQUENCE:1",
    "BEGIN:VALARM", `TRIGGER:-PT${nudgeBefore}M`, "ACTION:DISPLAY", `DESCRIPTION:Time to start: ${name}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ]), `update-${safeFilename(name)}.ics`);
}

// ─── Google Calendar OAuth + REST API ────────────────────────────────────────

const GCAL_TOKEN_KEY = "zen_gcal_token";
const GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const GCAL_API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

let _token: string | null = null;
let _tokenExpiry = 0;

function readStoredToken(): string | null {
  if (_token && Date.now() < _tokenExpiry) return _token;
  try {
    const raw = sessionStorage.getItem(GCAL_TOKEN_KEY);
    if (raw) {
      const { token, expiry } = JSON.parse(raw);
      if (Date.now() < expiry) { _token = token; _tokenExpiry = expiry; return token; }
    }
  } catch {}
  return null;
}

function storeToken(token: string, expiresIn: number) {
  _token = token;
  _tokenExpiry = Date.now() + (expiresIn - 60) * 1000;
  try { sessionStorage.setItem(GCAL_TOKEN_KEY, JSON.stringify({ token, expiry: _tokenExpiry })); } catch {}
}

export function clearGoogleToken() {
  _token = null; _tokenExpiry = 0;
  try { sessionStorage.removeItem(GCAL_TOKEN_KEY); } catch {}
}

function loadGIS(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as any).google?.accounts?.oauth2) { resolve(); return; }
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) { existing.addEventListener("load", () => resolve()); return; }
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load Google Identity Services"));
    document.head.appendChild(s);
  });
}

async function getAccessToken(): Promise<string> {
  const cached = readStoredToken();
  if (cached) return cached;

  await loadGIS();

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string;
  if (!clientId) throw new Error("VITE_GOOGLE_CLIENT_ID is not set");

  return new Promise((resolve, reject) => {
    const client = (window as any).google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: GCAL_SCOPE,
      callback: (resp: any) => {
        if (resp.error) { reject(new Error(resp.error_description ?? resp.error)); return; }
        storeToken(resp.access_token, Number(resp.expires_in));
        resolve(resp.access_token);
      },
      error_callback: (err: any) => reject(new Error(err.message ?? "OAuth error")),
    });
    client.requestAccessToken({ prompt: "" }); // "" = skip consent screen if already granted
  });
}

async function gcalFetch(url: string, options: RequestInit, retry = true): Promise<Response> {
  const token = await getAccessToken();
  const res = await fetch(url, {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (res.status === 401 && retry) {
    clearGoogleToken();
    return gcalFetch(url, options, false);
  }
  return res;
}

function buildGCalEvent(name: string, emoji: string, scheduledTime: string, duration: number, nudgeBefore: number) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const start = localDateTime(scheduledTime);
  const end   = localDateTime(scheduledTime, duration);
  return {
    summary: `${emoji} ${name}`,
    description: `Zen Focus habit – ${duration} min daily session`,
    start: { dateTime: start.toISOString(), timeZone: tz },
    end:   { dateTime: end.toISOString(),   timeZone: tz },
    recurrence: ["RRULE:FREQ=DAILY"],
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: nudgeBefore }] },
  };
}

/** Creates a recurring Google Calendar event. Returns the event ID to store. */
export async function createGoogleCalendarEvent(
  name: string, emoji: string, scheduledTime: string, duration: number, nudgeBefore: number,
): Promise<string> {
  const res = await gcalFetch(GCAL_API, {
    method: "POST",
    body: JSON.stringify(buildGCalEvent(name, emoji, scheduledTime, duration, nudgeBefore)),
  });
  if (!res.ok) throw new Error(`Google Calendar API ${res.status}`);
  const data = await res.json();
  return data.id as string;
}

/** Updates the event in Google Calendar (time, name, duration changed). */
export async function updateGoogleCalendarEvent(
  eventId: string, name: string, emoji: string, scheduledTime: string, duration: number, nudgeBefore: number,
): Promise<void> {
  const res = await gcalFetch(`${GCAL_API}/${eventId}`, {
    method: "PATCH",
    body: JSON.stringify(buildGCalEvent(name, emoji, scheduledTime, duration, nudgeBefore)),
  });
  if (!res.ok && res.status !== 404) throw new Error(`Google Calendar API ${res.status}`);
}

/** Deletes the recurring event from Google Calendar. */
export async function deleteGoogleCalendarEvent(eventId: string): Promise<void> {
  const res = await gcalFetch(`${GCAL_API}/${eventId}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404 && res.status !== 204) throw new Error(`Google Calendar API ${res.status}`);
}
