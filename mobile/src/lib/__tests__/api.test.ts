import { apiFetch } from "../api";

afterEach(() => jest.useRealTimers());

const hang = (_url: string, init: RequestInit) =>
  new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(new Error("aborted"))));

test("a slow AI reply can be given longer than the usual limit", async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn(hang) as any;
  const usual = jest.fn();
  const patient = jest.fn();
  apiFetch("/x", "t").catch(usual);
  apiFetch("/ai", "t", { timeoutMs: 45_000 }).catch(patient);
  await jest.advanceTimersByTimeAsync(10_000);
  expect(usual).toHaveBeenCalled();
  expect(patient).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(40_000);
  expect(patient).toHaveBeenCalled();
});
