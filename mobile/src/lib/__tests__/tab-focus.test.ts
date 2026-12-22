import { onOpenTab, openTab } from "../tab-focus";

test("a tab opened while the tabs are showing is switched to", () => {
  const seen: string[] = [];
  const stop = onOpenTab((t) => seen.push(t));
  openTab("focus");
  expect(seen).toEqual(["focus"]);
  stop();
});

test("a tab opened before the tabs exist is switched to once they appear, only once", () => {
  openTab("habits");
  const seen: string[] = [];
  onOpenTab((t) => seen.push(t))();
  onOpenTab((t) => seen.push(t))();
  expect(seen).toEqual(["habits"]);
});
