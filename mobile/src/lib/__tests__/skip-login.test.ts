import { shouldSkipLogin } from "../skip-login";

describe("shouldSkipLogin", () => {
  it("skips in a development build when switched on", () => {
    expect(shouldSkipLogin(true, "true")).toBe(true);
  });

  it("never skips in a release build, even when switched on", () => {
    expect(shouldSkipLogin(false, "true")).toBe(false);
  });

  it.each(["", "false", "1"])("stays off when the setting is %p", (setting) => {
    expect(shouldSkipLogin(true, setting)).toBe(false);
  });
});
