import { logger } from "./logger";

/**
 * Build-time environment variable validation.
 *
 * Call validateEnv() once at app startup (root _layout.tsx).
 * In development it throws immediately so misconfigured builds are caught
 * before any user interaction. In production it logs so a crash reporter
 * can capture the misconfiguration without hard-crashing.
 */

// Written out in full because Expo only substitutes literal process.env.NAME
// references at build time; process.env[name] is always undefined in a release.
const REQUIRED_ENV = {
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
};

export function validateEnv(): void {
  const missing = Object.entries(REQUIRED_ENV).filter(([, value]) => !value).map(([name]) => name);
  if (missing.length === 0) return;

  const msg =
    `[env] Missing required environment variables: ${missing.join(", ")}. ` +
    `Set them in your .env file (local dev) or EAS secrets (builds).`;

  if (__DEV__) {
    throw new Error(msg);
  } else {
    logger.error("env", msg);
  }
}
