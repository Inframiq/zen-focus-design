import { coachFailure, GREETING, toCoachHistory, UNREACHABLE } from "../coach";

const u = (content: string) => ({ id: "x", role: "user" as const, content });
const a = (content: string) => ({ id: "y", role: "assistant" as const, content });

test("only the real conversation is sent, starting with the user", () => {
  expect(toCoachHistory([a(GREETING), u("hi"), a("hello"), u("again"), a(UNREACHABLE)])).toEqual([
    { role: "user", content: "hi" },
    { role: "assistant", content: "hello" },
    { role: "user", content: "again" },
  ]);
});

test("a long chat is cut to recent messages and still starts with the user", () => {
  const long = Array.from({ length: 41 }, (_, i) => (i % 2 ? a(`a${i}`) : u(`u${i}`)));
  const sent = toCoachHistory(long);
  expect(sent.length).toBeLessThanOrEqual(20);
  expect(sent[0].role).toBe("user");
  expect(sent.at(-1)?.content).toBe("u40");
});

test("reaching the daily limit is explained, and never sent back as history", () => {
  const text = coachFailure(429, { detail: { code: "DAILY_LIMIT_REACHED" } });
  expect(text).toMatch(/today/i);
  expect(toCoachHistory([u("hi"), a(text)])).toHaveLength(1);
  expect(coachFailure(503, null)).toBe(UNREACHABLE);
});
