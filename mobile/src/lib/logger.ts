/**
 * Structured logger for Zen Focus.
 *
 * In development: writes to the console with timestamps and tags.
 * In production:  replace the body of `log` with your crash reporter
 *                 (e.g. Sentry.captureException / Sentry.addBreadcrumb).
 */

type LogLevel = "info" | "warn" | "error";

function log(
  level: LogLevel,
  tag: string,
  message: string,
  extra?: unknown
): void {
  // In production builds, swap console calls for your crash reporter SDK.
  // e.g. if (level === 'error') Sentry.captureException(extra ?? new Error(message));
  if (!__DEV__) return;

  const ts = new Date().toISOString().slice(11, 23); // HH:MM:SS.mmm
  const prefix = `[${ts}][${tag}]`;
  if (level === "error") {
    console.error(`${prefix} ${message}`, extra ?? "");
  } else if (level === "warn") {
    console.warn(`${prefix} ${message}`, extra ?? "");
  } else {
    console.log(`${prefix} ${message}`);
  }
}

export const logger = {
  info: (tag: string, msg: string) => log("info", tag, msg),
  warn: (tag: string, msg: string, err?: unknown) => log("warn", tag, msg, err),
  error: (tag: string, msg: string, err?: unknown) =>
    log("error", tag, msg, err),
};
