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
  const latest = useRef(callbacks);
  useEffect(() => {
    latest.current = callbacks;
  });

  useEffect(() => {
    let prev: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener("change", (next) => {
      if (prev === "active" && next !== "active") latest.current.onBackground?.();
      if (prev !== "active" && next === "active") latest.current.onForeground?.();
      prev = next;
    });
    return () => subscription.remove();
  }, []);
}
