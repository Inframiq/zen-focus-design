import { aiResetTime, lastNDays, localDateStr } from "../dates";

test("the date is the phone's local date, not the UTC date", () => {
  // 03:00 on 2 March in India is still 1 March in UTC
  expect(localDateStr(new Date("2026-03-01T21:30:00Z"))).toBe("2026-03-02");
});

test("last days end today and are in order", () => {
  expect(lastNDays(3, new Date(2026, 2, 1, 12))).toEqual(["2026-02-27", "2026-02-28", "2026-03-01"]);
});

test("AI messages come back at 5:30 AM in India", () => {
  expect(aiResetTime(new Date("2026-03-01T21:30:00Z"))).toBe("5:30 AM");
});
