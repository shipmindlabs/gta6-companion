import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

export type SettingsProps = {
  spoilers: boolean;
  onToggleSpoilers: (spoilers: boolean) => void;
  onExport: () => void;
  onReset: () => void;
};

const SPOILERS_LABEL = "Show mission titles you have not reached yet";
const EXPORT_LABEL = "Export the checklist as Markdown";
const RESET_LABEL = "Reset all progress";
const ERASE_LABEL = "Erase all progress, this cannot be undone";
const KEEP_LABEL = "Keep my progress";
const NO_NETWORK =
  "This app makes no network requests. Your checklist stays on this device, and the mission data is read from the repository the app is run from.";

export default function Settings({
  spoilers,
  onToggleSpoilers,
  onExport,
  onReset,
}: SettingsProps) {
  const [confirming, setConfirming] = useState(false);

  const ask = useCallback(() => setConfirming(true), []);
  const keep = useCallback(() => setConfirming(false), []);
  const erase = useCallback(() => {
    setConfirming(false);
    onReset();
  }, [onReset]);

  return (
    <View>
      <Text style={styles.title}>Settings</Text>
      <View style={styles.row}>
        <Text style={styles.rowText}>{SPOILERS_LABEL}</Text>
        <Switch
          accessibilityRole="switch"
          accessibilityLabel={SPOILERS_LABEL}
          value={spoilers}
          onValueChange={onToggleSpoilers}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={EXPORT_LABEL}
        style={styles.button}
        onPress={onExport}
      >
        <Text style={styles.buttonText}>Export checklist</Text>
      </Pressable>
      {confirming ? (
        <View style={styles.confirm}>
          <Text style={styles.warning}>
            This erases every mission and count stored on this device.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ERASE_LABEL}
            style={styles.danger}
            onPress={erase}
          >
            <Text style={styles.buttonText}>Erase everything</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={KEEP_LABEL}
            style={styles.button}
            onPress={keep}
          >
            <Text style={styles.buttonText}>Cancel</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={RESET_LABEL}
          style={styles.button}
          onPress={ask}
        >
          <Text style={styles.buttonText}>Reset progress</Text>
        </Pressable>
      )}
      <Text style={styles.note}>{NO_NETWORK}</Text>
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
    alignItems: "center",
    backgroundColor: "#161b22",
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 16,
  },
  rowText: {
    color: "#e6edf3",
    flex: 1,
    fontSize: 15,
    paddingRight: 12,
  },
  button: {
    alignItems: "center",
    backgroundColor: "#21262d",
    borderRadius: 10,
    marginTop: 12,
    paddingVertical: 14,
  },
  danger: {
    alignItems: "center",
    backgroundColor: "#8b1a1a",
    borderRadius: 10,
    marginTop: 12,
    paddingVertical: 14,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  confirm: {
    marginTop: 4,
  },
  warning: {
    color: "#f0b429",
    fontSize: 15,
    marginTop: 16,
  },
  note: {
    color: "#9aa4b2",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 24,
  },
});
