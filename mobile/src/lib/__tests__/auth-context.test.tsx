import React from "react";
// @ts-expect-error it comes without types
import renderer, { act } from "react-test-renderer";
import { AuthProvider, useAuth } from "../auth-context";
import { claimLocalData } from "../local-data";
import { restoreSession } from "../session";
import { supabase } from "../supabase";

jest.mock("../supabase", () => ({
  AUTH_STORAGE_KEY: "sb-test-auth-token",
  supabase: { auth: { onAuthStateChange: jest.fn(), startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() } },
}));
jest.mock("../session", () => ({ restoreSession: jest.fn() }));
jest.mock("../local-data", () => ({ claimLocalData: jest.fn(), silenceLocalReminders: jest.fn() }));

const session = { access_token: "new", user: { id: "alice" } };
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

let announce: (event: string, next: unknown) => void;
let seen: string[];

function Probe() {
  const { session: current, loading } = useAuth();
  seen.push(loading ? "loading" : current ? "signed in" : "signed out");
  return null;
}

async function start() {
  await act(async () => {
    renderer.create(<AuthProvider><Probe /></AuthProvider>);
  });
  await act(() => wait(60)); // effects only start once the first act() ends
}

beforeEach(() => {
  seen = [];
  (supabase.auth.onAuthStateChange as jest.Mock).mockImplementation((listener) => {
    announce = listener;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
  (claimLocalData as jest.Mock).mockImplementation(() => wait(20)); // the phone's storage takes a moment
});

test("a refreshed sign-in is never shown as signed out", async () => {
  // Supabase announces the new session just before the refresh returns
  (restoreSession as jest.Mock).mockImplementation(async () => {
    announce("TOKEN_REFRESHED", session);
    return session;
  });
  await start();
  expect(seen).not.toContain("signed out");
  expect(seen.at(-1)).toBe("signed in");
});

test("offline: the saved sign-in is used", async () => {
  (restoreSession as jest.Mock).mockResolvedValue(session);
  await start();
  expect(seen).not.toContain("signed out");
  expect(seen.at(-1)).toBe("signed in");
});

test("nobody signed in: finishes loading", async () => {
  (restoreSession as jest.Mock).mockResolvedValue(null);
  await start();
  expect(seen.at(-1)).toBe("signed out");
});

test("a failed restore doesn't load forever", async () => {
  (restoreSession as jest.Mock).mockRejectedValue(new Error("broken"));
  await start();
  expect(seen.at(-1)).toBe("signed out");
});
