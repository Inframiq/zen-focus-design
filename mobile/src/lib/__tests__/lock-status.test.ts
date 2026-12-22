import { readLockResponse } from "../lock-status";

const res = (status: number, body: unknown) =>
  ({ status, ok: status >= 200 && status < 300, json: async () => body }) as Response;
const lock = { id: "1", ends_at: "2026-03-01T10:00:00Z", locked_apps: ["instagram"], is_active: true };

test("an active lock is read", async () => {
  expect(await readLockResponse(res(200, lock))).toEqual({ kind: "locked", lock });
});

test("null from a healthy server means there is no lock", async () => {
  expect(await readLockResponse(res(200, null))).toEqual({ kind: "none" });
});

test.each([401, 404, 429, 500, 503])("status %i says nothing about the lock", async (status) => {
  expect(await readLockResponse(res(status, { detail: "x" }))).toEqual({ kind: "unknown" });
});

test("a malformed reply says nothing about the lock", async () => {
  expect(await readLockResponse(res(200, { hello: 1 }))).toEqual({ kind: "unknown" });
});
