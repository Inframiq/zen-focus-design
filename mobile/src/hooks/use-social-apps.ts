import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { COMMON_APP_IDS } from "@/lib/app-names";
import { logger } from "@/lib/logger";
import { getInstalledSocialApps, type InstalledApp } from "@/lib/native-lock";

// Kept between screens, so the list and the icons are there at once
let known: InstalledApp[] | null = null;

/** The social apps on this phone. Null until that's known. Looks again when the app is opened. */
export function useSocialApps(): InstalledApp[] | null {
  const [apps, setApps] = useState(known);

  useEffect(() => {
    let gone = false;
    const load = async () => {
      try {
        known = (await getInstalledSocialApps()) ?? COMMON_APP_IDS.map((id) => ({ id, icon: null }));
      } catch (err) {
        logger.error("useSocialApps", "could not read the installed apps", err);
        known ??= [];
      }
      if (!gone) setApps(known);
    };
    load();
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") load(); });
    return () => {
      gone = true;
      sub.remove();
    };
  }, []);

  return apps;
}
