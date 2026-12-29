import { Linking } from "react-native";
import { logger } from "./logger";

/** The page is served by our own backend (app/api/legal.py). */
export const PRIVACY_URL = `${process.env.EXPO_PUBLIC_API_URL ?? ""}/privacy`;

export function openPrivacyPolicy(): void {
  Linking.openURL(PRIVACY_URL).catch((err) => logger.warn("legal", "could not open the privacy policy", err));
}
