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
