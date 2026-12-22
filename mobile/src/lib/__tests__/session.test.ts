import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { authStorage } from "../auth-storage";
import { restoreSession } from "../session";
import { AUTH_STORAGE_KEY, supabase } from "../supabase";

jest.mock("../supabase", () => ({
  AUTH_STORAGE_KEY: "sb-test-auth-token",
  supabase: { auth: { refreshSession: jest.fn() } },
}));

const refresh = supabase.auth.refreshSession as jest.Mock;
const saved = { access_token: "old", refresh_token: "r", user: { id: "alice" } };

beforeEach(() => authStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(saved)));

test("online: uses the refreshed session", async () => {
  refresh.mockResolvedValue({ data: { session: { access_token: "new" } }, error: null });
  expect(await restoreSession()).toEqual({ access_token: "new" });
});

test("offline: stays signed in", async () => {
  refresh.mockResolvedValue({ data: { session: null }, error: new AuthRetryableFetchError("offline", 0) });
  expect(await restoreSession()).toEqual(saved);
});

test("no answer: stays signed in instead of hanging", async () => {
  refresh.mockReturnValue(new Promise(() => {}));
  expect(await restoreSession(20)).toEqual(saved);
});

test("revoked sign-in: signed out", async () => {
  refresh.mockResolvedValue({ data: { session: null }, error: new AuthApiError("revoked", 400, "refresh_token_not_found") });
  expect(await restoreSession()).toBeNull();
});

test("never signed in: signed out without calling the server", async () => {
  await authStorage.removeItem(AUTH_STORAGE_KEY);
  expect(await restoreSession()).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
});
