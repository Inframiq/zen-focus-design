import { isAuthRetryableFetchError, type Session } from "@supabase/supabase-js";
import { authStorage } from "./auth-storage";
import { logger } from "./logger";
import { AUTH_STORAGE_KEY, supabase } from "./supabase";

async function readSavedSession(): Promise<Session | null> {
  try {
    const raw = await authStorage.getItem(AUTH_STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    return saved?.refresh_token && saved?.user ? saved : null;
  } catch (err) {
    logger.error("session", "saved session is unreadable", err);
    return null;
  }
}

/**
 * The session to start the app with. Being offline is not being signed out: the
 * saved session is dropped only if Supabase itself rejects it.
 */
export async function restoreSession(timeoutMs = 5000): Promise<Session | null> {
  const saved = await readSavedSession();
  if (!saved) return null;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  const result = await Promise.race([supabase.auth.refreshSession(), timeout]);
  clearTimeout(timer);

  // No answer yet. If the refresh finishes later, onAuthStateChange reports it.
  if (!result) return saved;
  if (!result.error) return result.data.session;
  if (isAuthRetryableFetchError(result.error)) return saved;
  logger.warn("session", "sign-in is no longer valid", result.error);
  return null;
}
