import { StyleSheet, Text, View } from "react-native";

import { Club } from "@/constants/club";
import { principleLabel } from "@/lib/dupr";
import type { EvaluationScore } from "@/lib/queries/evaluations";

/** Five segments, filled up to the score (1 to 5). */
export function ScoreBar({ score, size = "large" }: { score: number; size?: "large" | "small" }) {
  const height = size === "large" ? 10 : 6;
  return (
    <View style={styles.bar} accessibilityLabel={`${score} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <View key={n} style={[styles.segment, { height }, n <= score && styles.segmentOn]} />
      ))}
    </View>
  );
}

/** Each principle's score, with its detailed criteria and the coach's comment. */
export function SkillScores({ scores }: { scores: EvaluationScore[] }) {
  if (scores.length === 0) return null;
  return (
    <View style={styles.list}>
      {scores.map((s) => (
        <View key={s.id ?? s.skill} style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.skill}>{principleLabel(s.skill)}</Text>
            <Text style={styles.value}>{s.score}/5</Text>
          </View>
          <ScoreBar score={s.score} />
          {!!s.comment && <Text style={styles.comment}>{s.comment}</Text>}
          {s.criteria.length > 0 && (
            <View style={styles.criteria}>
              {s.criteria.map((c) => (
                <View key={c.label} style={styles.criterion}>
                  <View style={styles.header}>
                    <Text style={styles.criterionLabel}>{c.label}</Text>
                    <Text style={styles.criterionValue}>{c.score}/5</Text>
                  </View>
                  <ScoreBar score={c.score} size="small" />
                  {!!c.comment && <Text style={styles.criterionComment}>{c.comment}</Text>}
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  card: { borderWidth: 1, borderColor: "#e2e5eb", borderRadius: 10, padding: 12, gap: 8 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  skill: { fontSize: 17, fontWeight: "700", flex: 1 },
  value: { fontSize: 17, fontWeight: "700", color: Club.red },
  bar: { flexDirection: "row", gap: 4 },
  segment: { flex: 1, borderRadius: 3, backgroundColor: "#e8e8e8" },
  segmentOn: { backgroundColor: Club.red },
  comment: { color: "#333", lineHeight: 20 },
  criteria: { gap: 10, marginTop: 4 },
  criterion: { gap: 4 },
  criterionLabel: { flex: 1, fontWeight: "600", color: "#333" },
  criterionValue: { fontWeight: "600", color: "#555" },
  criterionComment: { color: "#666", fontSize: 13, lineHeight: 18 },
});
