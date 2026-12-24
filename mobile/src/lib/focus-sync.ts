import { apiFetch } from "./api";
import { logger } from "./logger";
import { storage, STORAGE_KEYS } from "./storage";

export interface FinishedSession {
  minutes: number;
  /** ISO time. The server also uses it to recognise a session it already has. */
  endedAt: string;
}

const load = async () => (await storage.get<FinishedSession[]>(STORAGE_KEYS.PENDING_SESSIONS)) ?? [];

// One at a time, so a session added while sending isn't lost
let queue: Promise<unknown> = Promise.resolve();
function inTurn(job: () => Promise<void>): Promise<void> {
  const result = queue.then(job);
  queue = result.catch(() => {});
  return result;
}

/** Keeps a finished session on the phone until the server has it. */
export const queueSession = (session: FinishedSession) =>
  inTurn(async () => storage.set(STORAGE_KEYS.PENDING_SESSIONS, [...(await load()), session]));

/** Sends waiting sessions. Any that can't be sent now stay for the next call. */
export const sendSessions = (token: string) =>
  inTurn(async () => {
    let waiting = await load();
    while (waiting.length > 0) {
      const [next, ...rest] = waiting;
      try {
        const res = await apiFetch("/focus/sessions", token, {
          method: "POST",
          body: JSON.stringify({ duration_minutes: next.minutes, ended_at: next.endedAt }),
        });
        // 422: the server will never accept this one, so don't let it block the rest
        if (!res.ok && res.status !== 422) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        logger.warn("focus-sync", "sessions not sent, will retry", err);
        return;
      }
      waiting = rest;
      await storage.set(STORAGE_KEYS.PENDING_SESSIONS, waiting);
    }
  });
