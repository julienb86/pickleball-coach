import { StyleSheet, Text, View } from "react-native";

import { Club } from "@/constants/club";
import { CONFIDENCE_LABELS, formatDupr, levelLabel, type DuprConfidence } from "@/lib/dupr";

/** "DUPR 3.4 · Intermédiaire", with how sure the estimate is. */
export function DuprBadge({
  dupr,
  level,
  confidence,
}: {
  dupr: number | null;
  level: string | null;
  confidence?: DuprConfidence | null;
}) {
  const value = formatDupr(dupr);
  const label = levelLabel(level);
  if (!value && !label) return null;

  return (
    <View style={styles.row}>
      {value && (
        <View style={styles.badge}>
          <Text style={styles.caption}>DUPR estimé</Text>
          <Text style={styles.value}>{value}</Text>
        </View>
      )}
      <View style={styles.side}>
        {label && <Text style={styles.level}>{label}</Text>}
        {confidence && <Text style={styles.confidence}>{CONFIDENCE_LABELS[confidence]}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  badge: {
    backgroundColor: Club.red,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  caption: { color: "#fff", fontSize: 11, fontWeight: "600", textTransform: "uppercase" },
  value: { color: "#fff", fontSize: 28, fontWeight: "800" },
  side: { gap: 2, flex: 1 },
  level: { fontSize: 20, fontWeight: "700", color: Club.black },
  confidence: { color: "#666" },
});
