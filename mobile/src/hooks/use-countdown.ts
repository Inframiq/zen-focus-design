import { useState, useEffect } from "react";

const secondsUntil = (endsAt: string | undefined) =>
  endsAt ? Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000)) : 0;

export function useCountdown(endsAt: string | undefined): string {
  const [secs, setSecs] = useState(() => secondsUntil(endsAt));

  useEffect(() => {
    setSecs(secondsUntil(endsAt));
    const t = setInterval(() => setSecs(secondsUntil(endsAt)), 1000);
    return () => clearInterval(t);
  }, [endsAt]);

  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h ${m}m ${String(s).padStart(2, "0")}s`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}
