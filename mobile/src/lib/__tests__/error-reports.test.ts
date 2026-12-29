const post = jest.fn((..._args: any[]) => Promise.resolve({}));
const body = (call = 0) => JSON.parse(post.mock.calls[call][1].body);
let reportError: typeof import("../error-reports").reportError;

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = "https://api.test";
  global.fetch = post as any;
  jest.resetModules(); // forgets what was already sent
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  reportError = require("../error-reports").reportError;
});

test("sends the error once, however often it repeats", () => {
  for (let i = 0; i < 5; i++) reportError("storage", "save failed", new Error("disk full"));
  expect(post).toHaveBeenCalledTimes(1);
  expect(post.mock.calls[0][0]).toBe("https://api.test/client-errors");
  expect(body().detail).toContain("disk full");
});

test("never sends values that could hold personal data", () => {
  reportError("lock", "bad reply", { unlock_reason: "private" });
  expect(JSON.stringify(body())).not.toContain("private");
});

test("stops after ten different errors", () => {
  for (let i = 0; i < 30; i++) reportError("t", `error ${i}`);
  expect(post).toHaveBeenCalledTimes(10);
});

test("being offline causes no further error", async () => {
  post.mockRejectedValueOnce(new Error("offline"));
  expect(() => reportError("t", "x")).not.toThrow();
  await Promise.resolve();
});
