import { Pressable, StyleSheet, Text, View } from "react-native";

import type { RequirementRow } from "../../../src/index.ts";

export type RequirementsProps = {
  requirements: RequirementRow[];
  onSetCount: (id: string, count: number) => void;
};

// the fencing requirements are counted in dollars, which no one steps one at a time
function stepOf(row: RequirementRow): number {
  return row.needed >= 1000 ? 1000 : 1;
}

export default function Requirements({ requirements, onSetCount }: RequirementsProps) {
  return (
    <View>
      <Text style={styles.title}>100% requirements</Text>
      {requirements.map((row) => {
        const step = stepOf(row);

        return (
          <View key={row.id} style={styles.row}>
            <Text style={styles.name}>{row.title}</Text>
            <Text style={styles.detail}>
              {row.met ? "Done" : `${row.remaining} ${row.unit} to go`}
            </Text>
            <View style={styles.bar}>
              <View
                style={[styles.fill, { width: `${Math.round(row.fraction * 100)}%` }]}
              />
            </View>
            <View style={styles.stepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${step} from ${row.title}`}
                style={styles.step}
                onPress={() => onSetCount(row.id, Math.max(0, row.have - step))}
              >
                <Text style={styles.stepText}>-{step}</Text>
              </Pressable>
              <View
                accessible
                accessibilityLabel={row.accessibilityLabel}
                style={styles.count}
              >
                <Text style={styles.countText}>
                  {row.have} / {row.needed} {row.unit}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add ${step} to ${row.title}`}
                style={styles.step}
                onPress={() => onSetCount(row.id, row.have + step)}
              >
                <Text style={styles.stepText}>+{step}</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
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
  name: {
    color: "#e6edf3",
    fontSize: 17,
    fontWeight: "600",
  },
  detail: {
    color: "#9aa4b2",
    fontSize: 14,
    marginTop: 6,
  },
  bar: {
    backgroundColor: "#21262d",
    borderRadius: 3,
    height: 6,
    marginTop: 10,
    overflow: "hidden",
  },
  fill: {
    backgroundColor: "#2ea043",
    height: 6,
  },
  stepper: {
    alignItems: "center",
    flexDirection: "row",
    marginTop: 12,
  },
  step: {
    alignItems: "center",
    backgroundColor: "#21262d",
    borderRadius: 8,
    minWidth: 64,
    paddingVertical: 10,
  },
  stepText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
  },
  count: {
    alignItems: "center",
    flex: 1,
  },
  countText: {
    color: "#e6edf3",
    fontSize: 15,
  },
});
