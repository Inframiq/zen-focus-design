import { apiFetch } from "../api";
import { resetHabitSync, syncHabits } from "../habits-sync";

jest.mock("../api", () => ({ apiFetch: jest.fn() }));
const api = apiFetch as jest.Mock;
const state = (status: string) =>
  ({ lastResetDate: "2026-03-02", habits: [{ id: "a1", name: "Read", emoji: "📚", status }] }) as any;

beforeEach(resetHabitSync);

test("sends the full list with today's completions", async () => {
  api.mockResolvedValue({ ok: true });
  await syncHabits("tok", state("done"));
  const [path, token, options] = api.mock.calls[0];
  expect([path, token, options.method]).toEqual(["/habits/sync", "tok", "PUT"]);
  expect(JSON.parse(options.body)).toEqual({ habits: [{ client_id: "a1", name: "Read", icon: "📚", done: true }] });
});

test("doesn't resend when nothing changed", async () => {
  api.mockResolvedValue({ ok: true });
  await syncHabits("tok", state("done"));
  await syncHabits("tok", state("done"));
  expect(api).toHaveBeenCalledTimes(1);
});

test("tries again after a failure", async () => {
  api.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true });
  await syncHabits("tok", state("done"));
  await syncHabits("tok", state("done"));
  await syncHabits("tok", state("done"));
  await syncHabits("tok", state("done"));
  expect(api).toHaveBeenCalledTimes(3);
});
