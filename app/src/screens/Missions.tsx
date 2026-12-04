import { Pressable, StyleSheet, Text, View } from "react-native";

import type { ChapterRow, MissionRow } from "../../../src/index.ts";

export type MissionsProps = {
  chapter: ChapterRow;
  missions: MissionRow[];
  onToggleMission: (mission: MissionRow) => void;
  onUndoMission: (mission: MissionRow) => void;
  onBack: () => void;
};

const BACK_LABEL = "Back to the chapter list";
const HINT = "Tap a mission to tick it off, long-press to take it back off the list.";

export default function Missions({
  chapter,
  missions,
  onToggleMission,
  onUndoMission,
  onBack,
}: MissionsProps) {
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={BACK_LABEL}
        style={styles.back}
        onPress={onBack}
      >
        <Text style={styles.backText}>All chapters</Text>
      </Pressable>
      <Text style={styles.title}>{chapter.title}</Text>
      <Text style={styles.detail}>
        {chapter.done} of {chapter.total} missions, {chapter.percent}%
      </Text>
      <Text style={styles.hint}>{HINT}</Text>
      {missions.map((mission) => (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={mission.accessibilityLabel}
          accessibilityState={{ checked: mission.checked }}
          key={mission.id}
          style={styles.row}
          onPress={() => onToggleMission(mission)}
          onLongPress={() => onUndoMission(mission)}
        >
          <Text style={mission.checked ? styles.markOn : styles.mark}>
            {mission.checked ? "\u2713" : "\u00b7"}
          </Text>
          <Text style={mission.checked ? styles.nameOn : styles.name}>
            {mission.number}. {mission.title}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    paddingBottom: 12,
  },
  backText: {
    color: "#1f6feb",
    fontSize: 15,
  },
  title: {
    color: "#e6edf3",
    fontSize: 22,
    fontWeight: "700",
  },
  detail: {
    color: "#9aa4b2",
    fontSize: 14,
    marginTop: 6,
  },
  hint: {
    color: "#9aa4b2",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
    marginTop: 12,
  },
  row: {
    alignItems: "center",
    backgroundColor: "#161b22",
    borderRadius: 10,
    flexDirection: "row",
    marginBottom: 8,
    padding: 14,
  },
  mark: {
    color: "#9aa4b2",
    fontSize: 16,
    width: 26,
  },
  markOn: {
    color: "#2ea043",
    fontSize: 16,
    width: 26,
  },
  name: {
    color: "#e6edf3",
    flex: 1,
    fontSize: 16,
  },
  nameOn: {
    color: "#9aa4b2",
    flex: 1,
    fontSize: 16,
  },
});
