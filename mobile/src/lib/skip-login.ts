/**
 * Development only: opens the app without signing in, for when Supabase isn't
 * available. Set EXPO_PUBLIC_SKIP_LOGIN=true in .env. Release builds ignore it.
 * Nobody is signed in, so anything that needs the server still won't work.
 */
export function shouldSkipLogin(
  isDev: boolean = __DEV__,
  setting: string | undefined = process.env.EXPO_PUBLIC_SKIP_LOGIN
): boolean {
  return isDev && setting === "true";
}
