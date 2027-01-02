import { type AuthError, isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createRecoveryClient, supabase } from "./supabase";

export const MIN_PASSWORD = 8;

type Result = { error?: string };

/** An auth error in words that help, including when there's no connection. */
export const explain = (error: AuthError, otherwise = error.message) =>
  isAuthRetryableFetchError(error) ? "Couldn't connect. Check your connection and try again." : otherwise;

/**
 * Resets a forgotten password with a code sent by email. The Supabase "Reset
 * password" email template must contain {{ .Token }}.
 *
 * Checking the code signs that client in, so it's done on a separate one: the app
 * must not count as signed in until the new password is set.
 */
export function startPasswordReset(emailInput: string) {
  const email = emailInput.trim();
  const recovery = createRecoveryClient();
  let verified = false; // a code works only once, so don't check it again on a retry

  return {
    async sendCode(): Promise<Result> {
      const { error } = await recovery.auth.resetPasswordForEmail(email);
      return error ? { error: explain(error) } : {};
    },

    /** Sets the password and signs in. */
    async finish(code: string, password: string): Promise<Result> {
      if (password.length < MIN_PASSWORD) {
        return { error: `Password must be at least ${MIN_PASSWORD} characters.` };
      }
      if (!verified) {
        const { error } = await recovery.auth.verifyOtp({ email, token: code.trim(), type: "recovery" });
        if (error) return { error: explain(error, "That code is wrong or has expired. Check it, or send a new one.") };
        verified = true;
      }
      const { error } = await recovery.auth.updateUser({ password });
      if (error) return { error: explain(error) };

      const signIn = await supabase.auth.signInWithPassword({ email, password });
      return signIn.error ? { error: "Your password was changed, but signing in failed. Go back and sign in with it." } : {};
    },
  };
}
