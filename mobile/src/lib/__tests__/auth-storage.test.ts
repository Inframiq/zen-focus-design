import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { authStorage } from "../auth-storage";

const KEY = "sb-test-auth-token";
const big = JSON.stringify({ access_token: "é".repeat(5000) });

beforeEach(async () => {
  await AsyncStorage.clear();
  await authStorage.removeItem(KEY);
});

test("a sign-in larger than the secure store's limit is kept, encrypted only", async () => {
  await authStorage.setItem(KEY, big);
  expect(await authStorage.getItem(KEY)).toBe(big);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});

test("a shorter value fully replaces a longer one", async () => {
  await authStorage.setItem(KEY, big);
  await authStorage.setItem(KEY, "short");
  expect(await authStorage.getItem(KEY)).toBe("short");
});

test("an existing sign-in is moved over, so nobody is signed out by the update", async () => {
  await AsyncStorage.setItem(KEY, "old");
  expect(await authStorage.getItem(KEY)).toBe("old");
  expect(await AsyncStorage.getItem(KEY)).toBeNull();
  expect(await authStorage.getItem(KEY)).toBe("old");
});

test("removing leaves nothing behind", async () => {
  await authStorage.setItem(KEY, big);
  await authStorage.removeItem(KEY);
  expect(await authStorage.getItem(KEY)).toBeNull();
  expect((SecureStore as any).__size()).toBe(0);
});
