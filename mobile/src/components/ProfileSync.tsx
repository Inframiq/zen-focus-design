import { useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDiscipline } from "@/lib/discipline-context";
import { logger } from "@/lib/logger";
import { applyReminders } from "@/lib/reminders";

/**
 * Invisible. Keeps the server's copy of the timezone and discipline mode right:
 * they decide when "today" starts and how the score is worked out.
 */
export default function ProfileSync() {
  const { session, user } = useAuth();
  const { mode, loaded } = useDiscipline();
  const token = session?.access_token;

  useEffect(() => {
    if (!token || !loaded) return;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const save = (body: object) =>
      apiFetch("/users/me", token, { method: "PUT", body: JSON.stringify(body) });
    // Sent separately, so an unusual timezone name can't block the mode
    Promise.all([save({ discipline_mode: mode }), save({ timezone })]).catch((err) =>
      logger.warn("ProfileSync", "sync failed", err)
    );
    // The token changes hourly; once per user and mode, plus those refreshes, is enough
  }, [token, user?.id, mode, loaded]);

  // Signing out cancels these, so each sign-in puts them back
  useEffect(() => {
    if (user?.id) applyReminders();
  }, [user?.id]);

  return null;
}
