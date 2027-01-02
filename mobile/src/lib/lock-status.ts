export interface FocusLock {
  id: string;
  locked_apps: string[];
  duration_minutes: number;
  started_at: string;
  ends_at: string;
  is_active: boolean;
  time_remaining_seconds: number;
  unlocked_early: boolean;
  unlock_reason: string | null;
}

/**
 * Narrows an API response to FocusLock, returning null if the shape is wrong.
 * `ends_at` is moved to this phone's clock, which everything here compares it with. The
 * server's own time would end the lock early, or late, on a phone whose clock is wrong.
 */
export function parseLock(data: unknown): FocusLock | null {
  if (
    data === null ||
    typeof data !== "object" ||
    !("id" in data) ||
    !("ends_at" in data) ||
    !("locked_apps" in data)
  ) {
    return null;
  }
  const lock = data as FocusLock;
  if (typeof lock.time_remaining_seconds !== "number") return lock;
  return { ...lock, ends_at: new Date(Date.now() + lock.time_remaining_seconds * 1000).toISOString() };
}

export type LockStatus = { kind: "locked"; lock: FocusLock } | { kind: "none" } | { kind: "unknown" };

/**
 * Reads GET /focus/lock/active. Only a successful `null` means there's no lock.
 * An error must never look like the lock ended: the phone may still be blocking.
 */
export async function readLockResponse(res: Response): Promise<LockStatus> {
  if (!res.ok) return { kind: "unknown" };
  const body = await res.json();
  if (body === null) return { kind: "none" };
  const lock = parseLock(body);
  return lock ? { kind: "locked", lock } : { kind: "unknown" };
}

/** The longest unlock reason the server keeps. */
export const MAX_REASON = 500;

export interface UnlockAnswer {
  approved: boolean;
  message: string;
  /** The monk was never asked, so the message is the app's own. */
  failed?: boolean;
}
