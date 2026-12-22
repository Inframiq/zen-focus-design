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

/** Narrows an API response to FocusLock, returning null if the shape is wrong. */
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
  return data as FocusLock;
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
