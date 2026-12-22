import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { startPasswordReset } from "../password-reset";
import { createRecoveryClient, supabase } from "../supabase";

jest.mock("../supabase", () => ({
  supabase: { auth: { signInWithPassword: jest.fn() } },
  createRecoveryClient: jest.fn(),
}));

const ok = { data: {}, error: null };
const recovery = {
  resetPasswordForEmail: jest.fn(),
  verifyOtp: jest.fn(),
  updateUser: jest.fn(),
};
const signIn = supabase.auth.signInWithPassword as jest.Mock;

beforeEach(() => {
  (createRecoveryClient as jest.Mock).mockReturnValue({ auth: recovery });
  Object.values(recovery).forEach((f) => f.mockReset().mockResolvedValue(ok));
  signIn.mockReset().mockResolvedValue(ok);
});

test("a correct code changes the password, then signs in with it", async () => {
  const reset = startPasswordReset(" me@example.com ");
  expect(await reset.sendCode()).toEqual({});
  expect(await reset.finish(" 123456 ", "new-password")).toEqual({});
  expect(recovery.verifyOtp).toHaveBeenCalledWith({ email: "me@example.com", token: "123456", type: "recovery" });
  expect(recovery.updateUser).toHaveBeenCalledWith({ password: "new-password" });
  expect(signIn).toHaveBeenCalledWith({ email: "me@example.com", password: "new-password" });
});

test("a wrong code changes nothing and doesn't sign in", async () => {
  recovery.verifyOtp.mockResolvedValue({ error: new AuthApiError("Token has expired", 403, "otp_expired") });
  expect((await startPasswordReset("me@example.com").finish("000000", "new-password")).error).toMatch(/code/i);
  expect(recovery.updateUser).not.toHaveBeenCalled();
  expect(signIn).not.toHaveBeenCalled();
});

test("a rejected password can be corrected without a new code", async () => {
  recovery.updateUser.mockResolvedValueOnce({ error: new AuthApiError("Too weak", 422, "weak_password") });
  const reset = startPasswordReset("me@example.com");
  expect(await reset.finish("123456", "12345678")).toEqual({ error: "Too weak" });
  expect(signIn).not.toHaveBeenCalled();
  expect(await reset.finish("123456", "better-password")).toEqual({});
  expect(recovery.verifyOtp).toHaveBeenCalledTimes(1); // codes work only once
});

test("being offline isn't reported as a wrong code", async () => {
  recovery.verifyOtp.mockResolvedValue({ error: new AuthRetryableFetchError("fetch failed", 0) });
  expect((await startPasswordReset("me@example.com").finish("123456", "new-password")).error).toMatch(/connection/i);
});

test("a short password is refused before the code is used up", async () => {
  expect((await startPasswordReset("me@example.com").finish("123456", "short")).error).toMatch(/8 characters/);
  expect(recovery.verifyOtp).not.toHaveBeenCalled();
});

test("if only the sign-in fails, the user is told the password did change", async () => {
  signIn.mockResolvedValue({ error: new AuthRetryableFetchError("fetch failed", 0) });
  expect((await startPasswordReset("me@example.com").finish("123456", "new-password")).error).toMatch(/password was changed/i);
});
