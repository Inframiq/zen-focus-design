import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * Keeps the Supabase sign-in in the Keychain / Android Keystore.
 *
 * Those hold at most 2048 bytes per item and a sign-in is larger, so it's split
 * into numbered pieces. `<key>` holds "<generation>.<piece count>". New pieces are
 * written before it changes, so an interrupted save leaves the old value intact.
 */
const PIECE = 600; // characters; at most 3 bytes each
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }; // background checks need it

const pieceKey = (key: string, gen: number, i: number) => `${key}.${gen}.${i}`;

async function readHead(key: string): Promise<{ gen: number; count: number } | null> {
  const head = await SecureStore.getItemAsync(key, OPTIONS);
  if (!head) return null;
  const [gen, count] = head.split(".").map(Number);
  return { gen, count };
}

async function deletePieces(key: string, head: { gen: number; count: number } | null) {
  for (let i = 0; head && i < head.count; i++) {
    await SecureStore.deleteItemAsync(pieceKey(key, head.gen, i), OPTIONS);
  }
}

async function read(key: string): Promise<string | null> {
  const head = await readHead(key);
  if (!head) {
    // Versions before this one kept it unencrypted in AsyncStorage: move it over
    const old = await AsyncStorage.getItem(key);
    if (old) await write(key, old);
    return old;
  }
  let value = "";
  for (let i = 0; i < head.count; i++) {
    const piece = await SecureStore.getItemAsync(pieceKey(key, head.gen, i), OPTIONS);
    if (piece === null) return null;
    value += piece;
  }
  return value;
}

async function write(key: string, value: string): Promise<void> {
  const old = await readHead(key);
  const gen = old ? (old.gen + 1) % 1000 : 0;
  const count = Math.ceil(value.length / PIECE);
  for (let i = 0; i < count; i++) {
    await SecureStore.setItemAsync(pieceKey(key, gen, i), value.slice(i * PIECE, (i + 1) * PIECE), OPTIONS);
  }
  await SecureStore.setItemAsync(key, `${gen}.${count}`, OPTIONS);
  await deletePieces(key, old);
  await AsyncStorage.removeItem(key);
}

async function remove(key: string): Promise<void> {
  const head = await readHead(key);
  await SecureStore.deleteItemAsync(key, OPTIONS);
  await deletePieces(key, head);
  await AsyncStorage.removeItem(key);
}

// One at a time, so a read never sees a half-finished write
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(job);
  queue = result.catch(() => {});
  return result;
}

const secureStorage = {
  getItem: (key: string) => inTurn(() => read(key)),
  setItem: (key: string, value: string) => inTurn(() => write(key, value)),
  removeItem: (key: string) => inTurn(() => remove(key)),
};

// The dev-only web target has no secure store
export const authStorage = Platform.OS === "web" ? AsyncStorage : secureStorage;
