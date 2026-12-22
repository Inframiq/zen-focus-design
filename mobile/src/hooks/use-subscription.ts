import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { logger } from "@/lib/logger";

export interface Subscription {
  plan_type: "free" | "pro_monthly" | "pro_annual";
  status: string;
  is_pro: boolean;
  end_date: string | null;
  ai_messages_used_today: number;
  ai_messages_limit: number | null; // null = unlimited
}

/** The user's plan according to the server. Null until it's known. */
export function useSubscription() {
  const { session } = useAuth();
  const token = session?.access_token;
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  const refetch = useCallback(async () => {
    if (!token) return setSubscription(null);
    try {
      const res = await apiFetch("/subscriptions/me", token);
      if (res.ok) setSubscription(await res.json());
    } catch (err) {
      logger.warn("useSubscription", "could not load plan", err);
    }
  }, [token]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { subscription, refetch };
}
