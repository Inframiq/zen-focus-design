import { onboardingStatus } from "../onboarding";
import { storage, STORAGE_KEYS } from "../storage";

const reply = (status: number, body: unknown = {}) => {
  global.fetch = jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
};

beforeEach(() => storage.remove(STORAGE_KEYS.ONBOARDING_DONE));

test("a finished account on a new phone skips onboarding, and the phone remembers", async () => {
  reply(200, { onboarding_complete: true });
  expect(await onboardingStatus("t", 100)).toBe("done");
  expect(await storage.get(STORAGE_KEYS.ONBOARDING_DONE)).toBe(true);
});

test("a new account is sent to onboarding", async () => {
  reply(200, { onboarding_complete: false });
  expect(await onboardingStatus("t", 100)).toBe("needed");
});

test("a server that fails or can't be reached says nothing about onboarding", async () => {
  reply(503);
  expect(await onboardingStatus("t", 100)).toBe("unknown");
  global.fetch = jest.fn().mockRejectedValue(new TypeError("Network request failed"));
  expect(await onboardingStatus("t", 100)).toBe("unknown");
  expect(await storage.get(STORAGE_KEYS.ONBOARDING_DONE)).toBeFalsy();
});
