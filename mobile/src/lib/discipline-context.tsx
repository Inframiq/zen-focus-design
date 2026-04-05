import React, { createContext, useContext, useState, useEffect } from "react";
import { storage, STORAGE_KEYS } from "./storage";

export type DisciplineMode = "gentle" | "balanced" | "strict";

export const DISCIPLINE_CONFIG: Record<
  DisciplineMode,
  { label: string; desc: string; decay: number; floorMins: number; color: string }
> = {
  gentle: {
    label: "Gentle",
    desc: "Nudges slow down gradually (every 3 min minimum)",
    decay: 0.7,
    floorMins: 3,
    color: "#4ADE80",
  },
  balanced: {
    label: "Balanced",
    desc: "Firm nudges, floor at 2 minutes",
    decay: 0.62,
    floorMins: 2,
    color: "#60A5FA",
  },
  strict: {
    label: "Strict",
    desc: "Aggressive — nudges every 1 min at peak",
    decay: 0.5,
    floorMins: 1,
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
  config: (typeof DISCIPLINE_CONFIG)[DisciplineMode];
  changesLeft: number;
  changeMode: (next: DisciplineMode) => boolean;
}

const DisciplineContext = createContext<DisciplineContextType>({
  mode: "balanced",
  config: DISCIPLINE_CONFIG.balanced,
  changesLeft: 2,
  changeMode: () => false,
});

/** ISO date string for today: "YYYY-MM-DD". Locale-independent. */
function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

export function DisciplineProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<DisciplineStore>({
    mode: "balanced",
    date: todayISO(),
    changes: 0,
  });

  useEffect(() => {
    storage.get<DisciplineStore>(STORAGE_KEYS.DISCIPLINE).then((saved) => {
      if (!saved) return;
      const today = todayISO();
      if (saved.date !== today) {
        // New day — reset change count but keep the chosen mode
        setStore({ mode: saved.mode, date: today, changes: 0 });
      } else {
        setStore(saved);
      }
    });
  }, []);

  const changeMode = (next: DisciplineMode): boolean => {
    const today = todayISO();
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

  const today = todayISO();
  const changesLeft = store.date === today ? Math.max(0, 2 - store.changes) : 2;

  return (
    <DisciplineContext.Provider
      value={{
        mode: store.mode,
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
