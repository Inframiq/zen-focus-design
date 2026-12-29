import Constants from "expo-constants";
import { Platform } from "react-native";

const MAX_PER_RUN = 10; // an error that repeats mustn't flood the server
const sent = new Set<string>();

function describe(extra: unknown): string {
  if (extra instanceof Error) return extra.stack || `${extra.name}: ${extra.message}`;
  // Anything else could hold personal data, such as a server's reply
  return extra === undefined ? "" : `(${typeof extra})`;
}

/**
 * Sends an error to our server's log. Crashes that close the app aren't covered: those
 * show up in Play Console under Android vitals.
 */
export function reportError(tag: string, message: string, extra?: unknown): void {
  const key = `${tag}:${message}`;
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (!url || sent.has(key) || sent.size >= MAX_PER_RUN) return;
  sent.add(key);
  fetch(`${url}/client-errors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tag: tag.slice(0, 60),
      message: message.slice(0, 500),
      detail: describe(extra).slice(0, 4000),
      app_version: Constants.expoConfig?.version ?? "",
      platform: `${Platform.OS} ${Platform.Version}`.slice(0, 40),
    }),
  }).catch(() => {}); // offline: nothing more to do
}
