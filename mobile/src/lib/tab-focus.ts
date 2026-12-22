import { createContext, useContext } from "react";

interface TabFocusContextValue {
  activeIndex: number;
}

export const TabFocusContext = createContext<TabFocusContextValue>({ activeIndex: 0 });

/**
 * Returns whether this tab is currently the active (focused) tab.
 * Use this instead of useFocusEffect inside screens rendered by the custom pager.
 *
 * Tab indices:
 *  0 = Home, 1 = Focus, 2 = Coach, 3 = Progress, 4 = Profile, 5 = Habits
 */
export function useTabFocus(tabIndex: number) {
  const { activeIndex } = useContext(TabFocusContext);
  return { isFocused: activeIndex === tabIndex };
}

export type TabName = "index" | "focus" | "coach" | "progress" | "profile" | "habits";

let listener: ((tab: TabName) => void) | null = null;
let pending: TabName | null = null;

/**
 * Switches the pager to a tab. Use this, not router.navigate("/focus"): the pager
 * renders the screens itself, so the router can't move between them. From a screen
 * outside the tabs, also navigate to "/(tabs)".
 */
export function openTab(tab: TabName) {
  if (listener) listener(tab);
  else pending = tab;
}

/** For the pager only. Also delivers a tab requested before it appeared. */
export function onOpenTab(fn: (tab: TabName) => void): () => void {
  listener = fn;
  if (pending) {
    const tab = pending;
    pending = null;
    fn(tab);
  }
  return () => {
    if (listener === fn) listener = null;
  };
}
