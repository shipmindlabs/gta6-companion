import { Pressable, StyleSheet, Text, View } from "react-native";

import type { ChapterRow } from "../../../src/index.ts";

export type ChaptersProps = {
  chapters: ChapterRow[];
  onOpenChapter: (chapterId: string) => void;
};

export default function Chapters({ chapters, onOpenChapter }: ChaptersProps) {
  return (
    <View>
      <Text style={styles.title}>Chapters</Text>
      {chapters.map((chapter) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={chapter.accessibilityLabel}
          key={chapter.id}
          style={styles.row}
          onPress={() => onOpenChapter(chapter.id)}
        >
          <View style={styles.heading}>
            <Text style={styles.number}>{chapter.number}</Text>
            <Text style={chapter.locked ? styles.lockedName : styles.name}>
              {chapter.title}
            </Text>
          </View>
          <Text style={styles.detail}>
            {chapter.done} of {chapter.total} missions, {chapter.percent}%
          </Text>
          <View style={styles.bar}>
            <View style={[styles.fill, { width: `${chapter.percent}%` }]} />
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    color: "#e6edf3",
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 20,
  },
  row: {
    backgroundColor: "#161b22",
    borderRadius: 12,
    marginBottom: 12,
    padding: 16,
  },
  heading: {
    alignItems: "center",
    flexDirection: "row",
  },
  number: {
    color: "#9aa4b2",
    fontSize: 15,
    fontWeight: "700",
    width: 24,
  },
  name: {
    color: "#e6edf3",
    flex: 1,
    fontSize: 17,
    fontWeight: "600",
  },
  lockedName: {
    color: "#9aa4b2",
    flex: 1,
    fontSize: 17,
    fontStyle: "italic",
  },
  detail: {
    color: "#9aa4b2",
    fontSize: 14,
    marginTop: 8,
  },
  bar: {
    backgroundColor: "#21262d",
    borderRadius: 3,
    height: 6,
    marginTop: 10,
    overflow: "hidden",
  },
  fill: {
    backgroundColor: "#1f6feb",
    height: 6,
  },
});
