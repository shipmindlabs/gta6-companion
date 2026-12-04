import { registerRootComponent } from "expo";
import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { Progress, ProgressData } from "../src/index.ts";
import {
  TrackerStore,
  exportChecklist,
  homeSummary,
  loadChapters,
  loadMissions,
  loadRequirements,
} from "../src/index.ts";
import Home from "./src/screens/Home.tsx";
import Settings from "./src/screens/Settings.tsx";
import {
  clearTrackerLog,
  readSpoilers,
  trackerStorage,
  writeSpoilers,
} from "./src/storage.ts";

const DEVICE = "app";

const data: ProgressData = {
  chapters: loadChapters(),
  missions: loadMissions(undefined, { includeOptional: true }),
  requirements: loadRequirements(),
};

type Tab = "home" | "settings";

export default function App() {
  const [store, setStore] = useState<TrackerStore | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [spoilers, setSpoilers] = useState(false);
  const [tab, setTab] = useState<Tab>("home");

  useEffect(() => {
    let live = true;

    async function open(): Promise<void> {
      const opened = await TrackerStore.open({
        data,
        storage: trackerStorage,
        device: DEVICE,
      });
      const stored = await readSpoilers();

      if (live) {
        setStore(opened);
        setProgress(opened.progress);
        setSpoilers(stored);
      }
    }

    void open();

    return () => {
      live = false;
    };
  }, []);

  useEffect(() => store?.subscribe(setProgress), [store]);

  const summary = progress === null ? null : homeSummary(progress, data);
  const nextId = summary?.nextMission?.id;

  const markNextDone = useCallback(() => {
    if (store !== null && nextId !== undefined) {
      void store.markDone(nextId);
    }
  }, [store, nextId]);

  const shareChecklist = useCallback(() => {
    if (progress !== null) {
      void Share.share({
        message: exportChecklist(progress, data, { format: "markdown", spoilers }),
      });
    }
  }, [progress, spoilers]);

  const toggleSpoilers = useCallback((value: boolean) => {
    setSpoilers(value);
    void writeSpoilers(value);
  }, []);

  const resetProgress = useCallback(() => {
    const opened = store;
    if (opened === null) {
      return;
    }

    async function erase(): Promise<void> {
      await clearTrackerLog();
      await opened.load();
      setProgress(opened.progress);
    }

    void erase();
  }, [store]);

  const showHome = useCallback(() => setTab("home"), []);
  const showSettings = useCallback(() => setTab("settings"), []);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {summary === null ? (
          <Text style={styles.loading}>Loading your GTA 6 checklist.</Text>
        ) : tab === "home" ? (
          <Home summary={summary} onMarkNextDone={markNextDone} />
        ) : (
          <Settings
            spoilers={spoilers}
            onToggleSpoilers={toggleSpoilers}
            onExport={shareChecklist}
            onReset={resetProgress}
          />
        )}
      </ScrollView>
      <View style={styles.tabs}>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="Home"
          accessibilityState={{ selected: tab === "home" }}
          style={styles.tab}
          onPress={showHome}
        >
          <Text style={tab === "home" ? styles.tabTextOn : styles.tabText}>Home</Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="Settings"
          accessibilityState={{ selected: tab === "settings" }}
          style={styles.tab}
          onPress={showSettings}
        >
          <Text style={tab === "settings" ? styles.tabTextOn : styles.tabText}>
            Settings
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#0d1117",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  loading: {
    color: "#9aa4b2",
    fontSize: 16,
  },
  tabs: {
    flexDirection: "row",
    borderTopColor: "#1f2630",
    borderTopWidth: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 14,
    alignItems: "center",
  },
  tabText: {
    color: "#9aa4b2",
    fontSize: 15,
  },
  tabTextOn: {
    color: "#f0b429",
    fontSize: 15,
    fontWeight: "600",
  },
});

registerRootComponent(App);
