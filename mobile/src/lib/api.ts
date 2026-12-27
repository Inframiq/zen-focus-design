import { logger } from "./logger";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

export async function apiFetch(
  path: string,
  token: string,
  { timeoutMs = 8000, ...options }: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  if (!API_URL) {
    logger.error(
      "api",
      "EXPO_PUBLIC_API_URL is not set — all API calls will fail. " +
        "Set it in .env or EAS secrets."
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${API_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

/** AI replies regularly take longer than the usual limit. */
export const AI_TIMEOUT_MS = 45_000;

/** The free server sleeps when idle, and can take about a minute to wake up. */
export const WAKE_TIMEOUT_MS = 75_000;

export { API_URL };
