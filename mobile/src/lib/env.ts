/**
 * Build-time environment variable validation.
 *
 * Call validateEnv() once at app startup (root _layout.tsx).
 * In development it throws immediately so misconfigured builds are caught
 * before any user interaction. In production it logs so a crash reporter
 * can capture the misconfiguration without hard-crashing.
 */

const REQUIRED_ENV = [
  "EXPO_PUBLIC_SUPABASE_URL",
  "EXPO_PUBLIC_SUPABASE_ANON_KEY",
  "EXPO_PUBLIC_API_URL",
] as const;

export function validateEnv(): void {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
  if (missing.length === 0) return;

  const msg =
    `[env] Missing required environment variables: ${missing.join(", ")}. ` +
    `Set them in your .env file (local dev) or EAS secrets (builds).`;

  if (__DEV__) {
    throw new Error(msg);
  } else {
    // eslint-disable-next-line no-console
    console.error(msg);
  }
}
