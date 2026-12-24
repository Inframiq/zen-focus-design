import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch } from "../api";
import { queueSession, sendSessions } from "../focus-sync";
import { storage, STORAGE_KEYS } from "../storage";

jest.mock("../api", () => ({ apiFetch: jest.fn() }));
const send = apiFetch as jest.Mock;
const waiting = () => storage.get(STORAGE_KEYS.PENDING_SESSIONS);
const a = { minutes: 25, endedAt: "2026-03-01T10:00:00.000Z" };
const b = { minutes: 5, endedAt: "2026-03-01T11:00:00.000Z" };

beforeEach(async () => {
  await AsyncStorage.clear();
  send.mockReset();
});

test("a session finished offline is kept and sent later, once", async () => {
  send.mockRejectedValueOnce(new Error("offline"));
  await queueSession(a);
  await sendSessions("t");
  expect(await waiting()).toEqual([a]);

  send.mockResolvedValue({ ok: true, status: 201 });
  await queueSession(b);
  await Promise.all([sendSessions("t"), sendSessions("t")]);
  expect(await waiting()).toEqual([]);
  expect(send.mock.calls.slice(1).map((c) => JSON.parse(c[2].body))).toEqual([
    { duration_minutes: 25, ended_at: a.endedAt },
    { duration_minutes: 5, ended_at: b.endedAt },
  ]);
});

test("a server error keeps the session; a rejected one doesn't block the rest", async () => {
  await queueSession(a);
  await queueSession(b);
  send.mockResolvedValueOnce({ ok: false, status: 503 });
  await sendSessions("t");
  expect(await waiting()).toEqual([a, b]);
  send.mockResolvedValueOnce({ ok: false, status: 422 }).mockResolvedValueOnce({ ok: true, status: 201 });
  await sendSessions("t");
  expect(await waiting()).toEqual([]);
});
