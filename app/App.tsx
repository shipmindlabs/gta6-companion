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

import type { MissionRow, Progress, ProgressData } from "../src/index.ts";
import {
  TrackerStore,
  chapterList,
  exportChecklist,
  homeSummary,
  loadChapters,
  loadMissions,
  loadRequirements,
  missionList,
  requirementList,
} from "../src/index.ts";
import Chapters from "./src/screens/Chapters.tsx";
import Home from "./src/screens/Home.tsx";
import Missions from "./src/screens/Missions.tsx";
import Requirements from "./src/screens/Requirements.tsx";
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

type Tab = "home" | "chapters" | "requirements" | "settings";

const TABS: { id: Tab; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "chapters", label: "Chapters" },
  { id: "requirements", label: "Requirements" },
  { id: "settings", label: "Settings" },
];

export default function App() {
  const [store, setStore] = useState<TrackerStore | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [spoilers, setSpoilers] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [chapterId, setChapterId] = useState<string | null>(null);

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
  const chapters = progress === null ? [] : chapterList(progress, data, { spoilers });
  const chapter = chapters.find((row) => row.id === chapterId) ?? null;
  const missions =
    progress === null || chapter === null
      ? []
      : missionList(progress, data, chapter.id, { spoilers });
  const requirements = progress === null ? [] : requirementList(progress, data);

  const markNextDone = useCallback(() => {
    if (store !== null && nextId !== undefined) {
      void store.markDone(nextId);
    }
  }, [store, nextId]);

  const toggleMission = useCallback(
    (mission: MissionRow) => {
      if (store !== null) {
        void (mission.checked ? store.undo(mission.id) : store.markDone(mission.id));
      }
    },
    [store],
  );

  const undoMission = useCallback(
    (mission: MissionRow) => {
      if (store !== null) {
        void store.undo(mission.id);
      }
    },
    [store],
  );

  const setRequirementCount = useCallback(
    (id: string, count: number) => {
      if (store !== null) {
        void store.setCount(id, count);
      }
    },
    [store],
  );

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

  const showTab = useCallback((next: Tab) => {
    setTab(next);
    setChapterId(null);
  }, []);

  const closeChapter = useCallback(() => setChapterId(null), []);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {summary === null ? (
          <Text style={styles.loading}>Loading your GTA 6 checklist.</Text>
        ) : tab === "home" ? (
          <Home summary={summary} onMarkNextDone={markNextDone} />
        ) : tab === "chapters" ? (
          chapter === null ? (
            <Chapters chapters={chapters} onOpenChapter={setChapterId} />
          ) : (
            <Missions
              chapter={chapter}
              missions={missions}
              onToggleMission={toggleMission}
              onUndoMission={undoMission}
              onBack={closeChapter}
            />
          )
        ) : tab === "requirements" ? (
          <Requirements requirements={requirements} onSetCount={setRequirementCount} />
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
        {TABS.map((entry) => (
          <Pressable
            accessibilityRole="tab"
            accessibilityLabel={entry.label}
            accessibilityState={{ selected: tab === entry.id }}
            key={entry.id}
            style={styles.tab}
            onPress={() => showTab(entry.id)}
          >
            <Text style={tab === entry.id ? styles.tabTextOn : styles.tabText}>
              {entry.label}
            </Text>
          </Pressable>
        ))}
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
