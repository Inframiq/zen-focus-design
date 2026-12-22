import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { guardProgress, loadGuard, startGuard, stopGuard } from "../screen-guard";

test("starting sends repeating nudges and survives an app restart; stopping ends them", async () => {
  await AsyncStorage.clear();
  await startGuard(["Instagram"], 20, 5000);
  const [n] = await Notifications.getAllScheduledNotificationsAsync();
  expect(n.trigger).toMatchObject({ type: "timeInterval", seconds: 1200, repeats: true });
  expect(await loadGuard()).toEqual({ apps: ["Instagram"], intervalMin: 20, startedAt: 5000 });

  await stopGuard();
  expect(await Notifications.getAllScheduledNotificationsAsync()).toEqual([]);
  expect(await loadGuard()).toBeNull();
});

test("progress is worked out from the clock", () => {
  const guard = { apps: [], intervalMin: 20, startedAt: 0 };
  expect(guardProgress(guard, 45 * 60_000)).toEqual({ elapsedSec: 2700, nudges: 2, nextNudgeSec: 900 });
});
