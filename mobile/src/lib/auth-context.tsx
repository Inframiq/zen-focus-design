import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { logger } from "./logger";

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
    // refreshSession() verifies and refreshes the token with Supabase's servers,
    // unlike getSession() which just returns the cached (possibly expired) token.
    supabase.auth
      .refreshSession()
      .then(({ data: { session }, error }) => {
        if (error) {
          // Refresh token expired or invalid — session is dead, force sign-out
          logger.warn("auth", "refreshSession failed, clearing session", error);
          setSession(null);
        } else {
          setSession(session);
        }
      })
      .catch((err) => {
        logger.error("auth", "refreshSession threw unexpectedly", err);
        setSession(null);
      })
      .finally(() => setLoading(false));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" || event === "SIGNED_IN") {
        setSession(session);
      } else if (event === "SIGNED_OUT" || event === "TOKEN_REFRESH_FAILED") {
        setSession(null);
      } else {
        setSession(session);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) logger.warn("auth", "signOut returned error", error);
      // State is cleared by onAuthStateChange firing with null session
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
