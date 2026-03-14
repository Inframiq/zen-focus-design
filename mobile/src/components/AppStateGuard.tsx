import { useEffect } from "react";
import { useFocusLock } from "@/hooks/use-focus-lock";
import { useAppState } from "@/hooks/use-app-state";

/**
 * Invisible component. When app goes to background while lock is active,
 * fires a local notification so the user sees it even with app closed.
 * When app returns to foreground, refreshes lock state.
 */
export default function AppStateGuard() {
  const { lock, notifyBackground, fetchLock } = useFocusLock();

  useAppState({
    onBackground: async () => {
      if (lock) await notifyBackground();
    },
    onForeground: async () => {
      await fetchLock();
    },
  });

  return null;
}
