import { localDateStr } from "../dates";
import { recordFocus } from "../focus-progress";
import { storage, STORAGE_KEYS } from "../storage";

const ladder = () => storage.get<{ date: string; count: number }>(STORAGE_KEYS.LADDER_PROGRESS);
const minutes = () => storage.get<{ date: string; minutes: number }>(STORAGE_KEYS.FOCUS_MINUTES_TODAY);

beforeEach(async () => {
  await storage.remove(STORAGE_KEYS.LADDER_PROGRESS);
  await storage.remove(STORAGE_KEYS.FOCUS_MINUTES_TODAY);
});

test("a session finished today moves the ladder and adds its minutes", async () => {
  await recordFocus({ minutes: 1, durationSec: 30, endedAt: Date.now() });
  expect(await ladder()).toEqual({ date: localDateStr(), count: 1 });
  expect(await minutes()).toEqual({ date: localDateStr(), minutes: 1 });
});

test("only the current rung counts", async () => {
  await recordFocus({ minutes: 1, durationSec: 60, endedAt: Date.now() });
  expect(await ladder()).toBeNull();
});

test("a session that ended yesterday, noticed today, doesn't count for today", async () => {
  await recordFocus({ minutes: 1, durationSec: 30, endedAt: Date.now() - 86_400_000 });
  expect(await ladder()).toBeNull();
  expect(await minutes()).toBeNull();
});
