import React, { createContext, useContext, useState, useEffect } from "react";
import { storage, STORAGE_KEYS } from "./storage";
import { localDateStr } from "./dates";
import { useAuth } from "./auth-context";

export type DisciplineMode = "gentle" | "balanced" | "strict";

export const DISCIPLINE_CONFIG: Record<
  DisciplineMode,
  { label: string; desc: string; color: string }
> = {
  gentle: {
    label: "Gentle",
    desc: "Each social app you open costs 1 point",
    color: "#4ADE80",
  },
  balanced: {
    label: "Balanced",
    desc: "Each social app you open costs 2 points",
    color: "#60A5FA",
  },
  strict: {
    label: "Strict",
    desc: "Each social app you open costs 3 points",
    color: "#F87171",
  },
};

interface DisciplineStore {
  mode: DisciplineMode;
  date: string; // ISO date "YYYY-MM-DD"
  changes: number;
}

interface DisciplineContextType {
  mode: DisciplineMode;
  /** False until the saved mode has been read. */
  loaded: boolean;
  config: (typeof DISCIPLINE_CONFIG)[DisciplineMode];
  changesLeft: number;
  changeMode: (next: DisciplineMode) => boolean;
}

const DisciplineContext = createContext<DisciplineContextType>({
  mode: "balanced",
  loaded: false,
  config: DISCIPLINE_CONFIG.balanced,
  changesLeft: 2,
  changeMode: () => false,
});

export function DisciplineProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [loaded, setLoaded] = useState(false);
  const [store, setStore] = useState<DisciplineStore>({
    mode: "balanced",
    date: localDateStr(),
    changes: 0,
  });

  // Reload per account, since each has its own saved mode
  useEffect(() => {
    setLoaded(false);
    if (!user?.id) return;
    storage.get<DisciplineStore>(STORAGE_KEYS.DISCIPLINE).then((saved) => {
      const today = localDateStr();
      if (saved?.date === today) setStore(saved);
      // New day — reset change count but keep the chosen mode
      else setStore({ mode: saved?.mode ?? "balanced", date: today, changes: 0 });
      setLoaded(true);
    });
  }, [user?.id]);

  const changeMode = (next: DisciplineMode): boolean => {
    const today = localDateStr();
    const currentChanges = store.date === today ? store.changes : 0;
    if (currentChanges >= 2) return false;

    const updated: DisciplineStore = {
      mode: next,
      date: today,
      changes: currentChanges + 1,
    };
    setStore(updated);
    storage.set(STORAGE_KEYS.DISCIPLINE, updated);
    return true;
  };

  const today = localDateStr();
  const changesLeft = store.date === today ? Math.max(0, 2 - store.changes) : 2;

  return (
    <DisciplineContext.Provider
      value={{
        mode: store.mode,
        loaded,
        config: DISCIPLINE_CONFIG[store.mode],
        changesLeft,
        changeMode,
      }}
    >
      {children}
    </DisciplineContext.Provider>
  );
}

export const useDiscipline = () => useContext(DisciplineContext);
