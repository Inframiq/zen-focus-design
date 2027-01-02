import { apiFetch } from "./api";
import { storage, STORAGE_KEYS } from "./storage";

/**
 * Asks the server if this phone doesn't know, so a new phone doesn't repeat onboarding.
 * "unknown" when it can't say: asking again would replace answers the account already has.
 */
export async function onboardingStatus(token: string, timeoutMs: number): Promise<"done" | "needed" | "unknown"> {
  if (await storage.get<boolean>(STORAGE_KEYS.ONBOARDING_DONE)) return "done";
  try {
    const res = await apiFetch("/users/me", token, { timeoutMs });
    if (!res.ok) return "unknown";
    if (!(await res.json()).onboarding_complete) return "needed";
    await storage.set(STORAGE_KEYS.ONBOARDING_DONE, true);
    return "done";
  } catch {
    return "unknown";
  }
}
