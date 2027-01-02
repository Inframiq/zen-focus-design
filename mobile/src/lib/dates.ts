/** "YYYY-MM-DD" in the phone's own timezone. Don't use toISOString() for days: it's UTC. */
export function localDateStr(d: Date = new Date()): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** The last n local dates, oldest first, ending with today. */
export function lastNDays(n: number, today: Date = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (n - 1 - i));
    return localDateStr(d);
  });
}

/** When the daily AI messages come back (midnight UTC), on this phone's clock: "5:30 AM". */
export function aiResetTime(now: Date = new Date()): string {
  const reset = new Date(now);
  reset.setUTCHours(24, 0, 0, 0);
  const h = reset.getHours();
  return `${h % 12 || 12}:${String(reset.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
