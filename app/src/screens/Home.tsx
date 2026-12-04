import { Pressable, StyleSheet, Text, View } from "react-native";

import type { HomeSummary } from "../../../src/index.ts";

export type HomeProps = {
  summary: HomeSummary;
  onMarkNextDone: () => void;
};

export default function Home({ summary, onMarkNextDone }: HomeProps) {
  const next = summary.nextMission;
  const story = `${summary.story.percent}% done, ${summary.story.done} of ${summary.story.total} story missions`;
  const requirements = `${summary.requirementsMet} of ${summary.requirementsTotal} requirements met`;

  return (
    <View>
      <Text style={styles.title}>GTA 6 100% tracker</Text>
      <View accessible accessibilityLabel={summary.accessibilityLabel} style={styles.card}>
        <Text style={styles.label}>Next mission</Text>
        <Text style={styles.next}>{next === null ? "Story complete" : next.title}</Text>
        <Text style={styles.detail}>{story}</Text>
        <Text style={styles.detail}>{requirements}</Text>
      </View>
      {next === null ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={next.accessibilityLabel}
          style={styles.button}
          onPress={onMarkNextDone}
        >
          <Text style={styles.buttonText}>Mark done</Text>
        </Pressable>
      )}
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
  card: {
    backgroundColor: "#161b22",
    borderRadius: 12,
    padding: 18,
  },
  label: {
    color: "#9aa4b2",
    fontSize: 13,
    textTransform: "uppercase",
  },
  next: {
    color: "#f0b429",
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 12,
    marginTop: 6,
  },
  detail: {
    color: "#e6edf3",
    fontSize: 15,
    marginTop: 4,
  },
  button: {
    alignItems: "center",
    backgroundColor: "#1f6feb",
    borderRadius: 10,
    marginTop: 16,
    paddingVertical: 14,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
