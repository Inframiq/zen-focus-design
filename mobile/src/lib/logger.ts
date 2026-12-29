import { reportError } from "./error-reports";

/**
 * In development: writes to the console with timestamps and tags.
 * In release builds: sends errors to our server's log, and drops the rest.
 * Never put personal data in a message.
 */

type LogLevel = "info" | "warn" | "error";

function log(
  level: LogLevel,
  tag: string,
  message: string,
  extra?: unknown
): void {
  if (!__DEV__) {
    if (level === "error") reportError(tag, message, extra);
    return;
  }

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
