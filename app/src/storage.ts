import AsyncStorage from "@react-native-async-storage/async-storage";

import type { StorageAdapter } from "../../src/tracker/log.ts";

const LOG_KEY = "gta6-companion/tracker-log";
const SPOILERS_KEY = "gta6-companion/spoilers";

export const trackerStorage: StorageAdapter = {
  read(): Promise<string | null> {
    return AsyncStorage.getItem(LOG_KEY);
  },
  async write(text: string): Promise<void> {
    await AsyncStorage.setItem(LOG_KEY, text);
  },
};

export async function clearTrackerLog(): Promise<void> {
  await AsyncStorage.removeItem(LOG_KEY);
}

export async function readSpoilers(): Promise<boolean> {
  return (await AsyncStorage.getItem(SPOILERS_KEY)) === "on";
}

export async function writeSpoilers(spoilers: boolean): Promise<void> {
  await AsyncStorage.setItem(SPOILERS_KEY, spoilers ? "on" : "off");
}
