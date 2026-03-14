import { createContext, useContext, useState, useCallback, ReactNode } from "react";

export type DisciplineMode = "gentle" | "balanced" | "strict";

const STORAGE_KEY = "zen_discipline";
const MAX_DAILY_CHANGES = 2;

export const DISCIPLINE_CONFIG: Record<
  DisciplineMode,
  { label: string; desc: string; decay: number; floorMins: number; color: string }
> = {
  gentle: {
    label: "Gentle",
    desc: "Soft reminders, flexible scheduling",
    decay: 0.70,   // slow → 20→14→10→7→5→3 min
    floorMins: 3,
    color: "hsl(142 50% 35%)",
  },
  balanced: {
    label: "Balanced",
    desc: "Consistent nudges, moderate goals",
    decay: 0.62,   // standard → 20→12→7→4→2 min
    floorMins: 2,
    color: "hsl(235 52% 40%)",
  },
  strict: {
    label: "Strict",
    desc: "Strong accountability, daily commitments",
    decay: 0.50,   // aggressive → 20→10→5→2→1 min
    floorMins: 1,
    color: "hsl(15 65% 32%)",
  },
};

interface DisciplineState {
  mode: DisciplineMode;
  changesUsedToday: number;
  canChange: boolean;
  changeMode: (next: DisciplineMode) => boolean; // returns false if limit hit
}

const DisciplineContext = createContext<DisciplineState | null>(null);

function loadStored(): { mode: DisciplineMode; changesUsedToday: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { mode: "balanced", changesUsedToday: 0 };
    const { mode, date, changes } = JSON.parse(raw);
    const today = new Date().toISOString().slice(0, 10);
    // Reset count if it's a new day
    const count = date === today ? (changes ?? 0) : 0;
    return { mode: mode ?? "balanced", changesUsedToday: count };
  } catch {
    return { mode: "balanced", changesUsedToday: 0 };
  }
}

export function DisciplineProvider({ children }: { children: ReactNode }) {
  const initial = loadStored();
  const [mode, setMode] = useState<DisciplineMode>(initial.mode);
  const [changesUsedToday, setChangesUsedToday] = useState(initial.changesUsedToday);

  const canChange = changesUsedToday < MAX_DAILY_CHANGES;

  const changeMode = useCallback(
    (next: DisciplineMode): boolean => {
      if (next === mode) return true; // same mode, no cost
      const current = loadStored();
      const today = new Date().toISOString().slice(0, 10);
      const usedToday = current.changesUsedToday;
      if (usedToday >= MAX_DAILY_CHANGES) return false;

      const newCount = usedToday + 1;
      setMode(next);
      setChangesUsedToday(newCount);
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ mode: next, date: today, changes: newCount })
      );
      return true;
    },
    [mode]
  );

  return (
    <DisciplineContext.Provider value={{ mode, changesUsedToday, canChange, changeMode }}>
      {children}
    </DisciplineContext.Provider>
  );
}

export function useDiscipline() {
  const ctx = useContext(DisciplineContext);
  if (!ctx) throw new Error("useDiscipline must be used inside DisciplineProvider");
  return ctx;
}
