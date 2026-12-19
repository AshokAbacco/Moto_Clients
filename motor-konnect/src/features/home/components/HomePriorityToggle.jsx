// Home filter: choose whether services or garages are shown first.
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import useAppStore from "../../../store/useAppStore";

const PRIMARY_BLUE = "#1E3A5F";
const OPTIONS = [
  { key: "services", label: "Services", icon: "construct-outline" },
  { key: "garages", label: "Garages", icon: "storefront-outline" },
];

export default function HomePriorityToggle() {
  const priority = useAppStore((s) => s.homePriority);
  const setPriority = useAppStore((s) => s.setHomePriority);

  return (
    <View style={styles.row}>
      <Text style={styles.label}>Show first</Text>
      <View style={styles.segment}>
        {OPTIONS.map((o) => {
          const on = priority === o.key;
          return (
            <TouchableOpacity
              key={o.key}
              style={[styles.option, on && styles.optionOn]}
              onPress={() => setPriority(o.key)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Ionicons name={o.icon} size={14} color={on ? "#fff" : PRIMARY_BLUE} />
              <Text style={[styles.optionText, on && styles.optionTextOn]}>{o.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { fontSize: 13, fontWeight: "700", color: "#6B7280" },
  segment: {
    flexDirection: "row",
    backgroundColor: "#EEF1F6",
    borderRadius: 12,
    padding: 3,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
  },
  optionOn: { backgroundColor: PRIMARY_BLUE },
  optionText: { fontSize: 13, fontWeight: "700", color: PRIMARY_BLUE },
  optionTextOn: { color: "#fff" },
});
