import { readFileSync } from "fs";
import { join } from "path";
import { APP_IDS, appName, pickedApps } from "../app-names";

const java = (file: string) =>
  readFileSync(join(__dirname, `../../../android/app/src/main/java/com/zenfocus/${file}.java`), "utf8");

test("every app has its own gate color, except YouTube, which is red", () => {
  const colored = [...java("GateColors").matchAll(/BY_ID\.put\("(\w+)"/g)].map((m) => m[1]);
  expect(colored.sort()).toEqual(APP_IDS.filter((id) => id !== "youtube").sort());
});

test("the app and Android know the same apps, in the same order", () => {
  expect([...java("SocialApps").matchAll(/^\s+add\("(\w+)"/gm)].map((m) => m[1])).toEqual(APP_IDS);
});

test("only offers apps that are on the phone", () => {
  const phone = ["instagram", "youtube", "snapchat", "discord"];
  const usual = ["instagram", "youtube", "twitter", "tiktok"];
  expect(pickedApps(phone, null, usual)).toEqual(["instagram", "youtube"]);
  expect(pickedApps(phone, ["snapchat", "reddit"], usual)).toEqual(["snapchat"]);
  expect(pickedApps(phone, [], usual)).toEqual([]);
});

test("an unknown app shows its id", () => expect(appName("newapp")).toBe("newapp"));

test("WhatsApp is never offered: a lock would cover emergency calls", () => {
  expect(APP_IDS).not.toContain("whatsapp");
  expect(java("SocialApps")).not.toContain("com.whatsapp");
});
