import React, { createContext, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import type { Session, User } from "@supabase/supabase-js";
import { authStorage } from "./auth-storage";
import { AUTH_STORAGE_KEY, supabase } from "./supabase";
import { logger } from "./logger";
import { claimLocalData, silenceLocalReminders } from "./local-data";
import { restoreSession } from "./session";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let latest = 0;
    // Shows a session only once this phone's data belongs to that user. Loading ends
    // here, with the session: any earlier and the sign-in screen flashes.
    const apply = async (next: Session | null) => {
      const turn = ++latest;
      try {
        if (next) await claimLocalData(next.user.id);
        if (turn === latest) setSession(next);
      } finally {
        if (turn === latest) setLoading(false);
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      // Startup is handled by restoreSession, which copes with being offline.
      if (event !== "INITIAL_SESSION") apply(next);
    });

    restoreSession()
      // A refresh is announced above before it returns here, and is then already being applied
      .then((restored) => (latest === 0 ? apply(restored) : undefined))
      .catch((err) => {
        logger.error("auth", "could not restore session", err);
        if (latest === 0) setLoading(false);
      });

    // Supabase needs to be told when a native app is in the foreground, or it
    // stops refreshing the token.
    supabase.auth.startAutoRefresh();
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });

    return () => {
      subscription.unsubscribe();
      appState.remove();
    };
  }, []);

  const signOut = async () => {
    try {
      // "local" signs out this phone only
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        // Offline, Supabase keeps the saved sign-in, which would come back on restart
        logger.warn("auth", "signOut returned error", error);
        await authStorage.removeItem(AUTH_STORAGE_KEY);
      }
      setSession(null);
      await silenceLocalReminders();
    } catch (err) {
      logger.error("auth", "signOut threw unexpectedly", err);
      // Force clear local session even if the remote call failed
      setSession(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ session, user: session?.user ?? null, loading, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
