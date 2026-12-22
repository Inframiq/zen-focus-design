import { createClient, processLock } from "@supabase/supabase-js";
import { Platform } from "react-native";
import { authStorage } from "./auth-storage";

// Env vars are validated at startup by validateEnv() in _layout.tsx.
// Empty strings here prevent a crash at module load time if they're missing;
// the validateEnv() call will surface the error with a clear message instead.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

// Same as Supabase's own default. Set explicitly because session.ts reads it.
const projectRef = supabaseUrl.replace(/^https?:\/\//, "").split(/[.:/]/)[0];
export const AUTH_STORAGE_KEY = `sb-${projectRef}-auth-token`;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: authStorage,
    storageKey: AUTH_STORAGE_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // On web (dev/browser-testing target only) the default navigatorLock uses
    // the Web Locks API across tabs, which throws "Lock broken by another
    // request with the 'steal' option" whenever a stale tab/hot-reload leaves
    // an orphaned lock. processLock scopes the lock to this JS process instead,
    // avoiding cross-tab contention entirely. Native builds never hit
    // navigatorLock anyway (no navigator.locks in the RN runtime).
    ...(Platform.OS === "web" ? { lock: processLock } : {}),
  },
});

/** A separate client that keeps its sign-in in memory only. For password resets. */
export const createRecoveryClient = () =>
  createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storageKey: `${AUTH_STORAGE_KEY}-recovery`,
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      ...(Platform.OS === "web" ? { lock: processLock } : {}),
    },
  });
