import { readFileSync } from "fs";
import { join } from "path";
import { APP_IDS, appName, pickedApps } from "../app-names";

test("the app and Android know the same apps, in the same order", () => {
  const java = readFileSync(join(__dirname, "../../../android/app/src/main/java/com/zenfocus/SocialApps.java"), "utf8");
  expect([...java.matchAll(/^\s+add\("(\w+)"/gm)].map((m) => m[1])).toEqual(APP_IDS);
});

test("only offers apps that are on the phone", () => {
  const phone = ["instagram", "youtube", "snapchat", "whatsapp"];
  const usual = ["instagram", "youtube", "twitter", "tiktok"];
  expect(pickedApps(phone, null, usual)).toEqual(["instagram", "youtube"]);
  expect(pickedApps(phone, ["snapchat", "reddit"], usual)).toEqual(["snapchat"]);
  expect(pickedApps(phone, [], usual)).toEqual([]);
});

test("an unknown app shows its id", () => expect(appName("newapp")).toBe("newapp"));
