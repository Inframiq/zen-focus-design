import { useEffect } from "react";
import { useFocusLock } from "@/hooks/use-focus-lock";

/**
 * Invisible component mounted in AppLayout.
 * When the user leaves the app (switches tab / minimises browser) while a
 * focus lock is active, it tells the Service Worker to fire a notification:
 *   "Instagram is locked for 45 min. Tap to reflect and unlock."
 * Tapping the notification opens the app and navigates to /lock.
 */
export default function AppSwitchGuard() {
  const { lock, notifySwitchAway } = useFocusLock();

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && lock) {
        notifySwitchAway();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [lock, notifySwitchAway]);

  return null;
}
