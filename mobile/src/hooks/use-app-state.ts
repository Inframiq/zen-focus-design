import { useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";

/**
 * Calls `onBackground` when the app transitions to background/inactive.
 * Calls `onForeground` when it returns to active.
 */
export function useAppState(callbacks: {
  onBackground?: () => void;
  onForeground?: () => void;
}) {
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;

      if (
        (prev === "active") &&
        (nextState === "background" || nextState === "inactive")
      ) {
        callbacks.onBackground?.();
      }

      if (
        (prev === "background" || prev === "inactive") &&
        nextState === "active"
      ) {
        callbacks.onForeground?.();
      }
    });

    return () => subscription.remove();
  }, [callbacks.onBackground, callbacks.onForeground]);
}
