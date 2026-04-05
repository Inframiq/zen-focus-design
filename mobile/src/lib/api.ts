import { logger } from "./logger";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

export async function apiFetch(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<Response> {
  if (!API_URL) {
    logger.error(
      "api",
      "EXPO_PUBLIC_API_URL is not set — all API calls will fail. " +
        "Set it in .env or EAS secrets."
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000); // 8 s timeout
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

export { API_URL };
