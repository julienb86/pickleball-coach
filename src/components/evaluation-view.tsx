import { Image } from "expo-image";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { DuprBadge } from "@/components/dupr-badge";
import { SkillScores } from "@/components/skill-scores";
import { Club } from "@/constants/club";
import { principleLevelLabel } from "@/lib/exercise-library";
import { useFrameUrls, type Evaluation, type EvaluationItem } from "@/lib/queries/evaluations";

/** A strip of frames (the first of each burst): what the analysis was based on. */
export function FrameStrip({ framePaths }: { framePaths: string[] }) {
  const { data: urls } = useFrameUrls(framePaths);
  if (!urls?.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {urls.map((url) => (
        <Image key={url} source={{ uri: url }} style={styles.frame} contentFit="cover" />
      ))}
    </ScrollView>
  );
}

function Items({ items, kind }: { items: EvaluationItem[]; kind: EvaluationItem["kind"] }) {
  const list = items.filter((i) => i.kind === kind);
  if (list.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{kind === "conseil" ? "Mes conseils" : "Exercices recommandés"}</Text>
      {list.map((item, index) => (
        <View key={item.id ?? `${kind}-${index}`} style={styles.item}>
          <Text style={styles.itemTitle}>
            {kind === "conseil" ? `${index + 1}. ` : "🏓 "}
            {item.title}
          </Text>
          {kind === "exercice" && (item.category || item.difficulty) && (
            <Text style={styles.itemTag}>{principleLevelLabel(item.category, item.difficulty)}</Text>
          )}
          {!!item.description && <Text style={styles.itemText}>{item.description}</Text>}
        </View>
      ))}
    </View>
  );
}

/** The evaluation as the player sees it (also the coach's preview). */
export function EvaluationView({ evaluation }: { evaluation: Evaluation }) {
  return (
    <View style={styles.container}>
      <DuprBadge
        dupr={evaluation.dupr_estimate}
        level={evaluation.global_level}
        confidence={evaluation.dupr_confidence}
      />

      {!!evaluation.summary && <Text style={styles.summary}>{evaluation.summary}</Text>}

      {evaluation.strengths.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Points forts</Text>
          {evaluation.strengths.map((s) => (
            <Text key={s} style={styles.strength}>
              ✅ {s}
            </Text>
          ))}
        </View>
      )}

      {evaluation.evaluation_scores.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <SkillScores scores={evaluation.evaluation_scores} />
        </View>
      )}

      <Items items={evaluation.evaluation_items} kind="conseil" />
      <Items items={evaluation.evaluation_items} kind="exercice" />

      {evaluation.frame_paths.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Images analysées</Text>
          <FrameStrip framePaths={evaluation.frame_paths} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 18 },
  summary: { fontSize: 16, lineHeight: 23, color: "#222" },
  section: { gap: 10 },
  sectionTitle: { fontSize: 19, fontWeight: "700", color: Club.black },
  strength: { fontSize: 15, color: "#333" },
  item: { backgroundColor: "#f7f7f8", borderRadius: 10, padding: 12, gap: 4 },
  itemTitle: { fontSize: 16, fontWeight: "700" },
  itemTag: { color: Club.redDark, fontSize: 13, fontWeight: "600" },
  itemText: { color: "#333", lineHeight: 20 },
  strip: { gap: 8 },
  frame: { width: 140, height: 80, borderRadius: 6, backgroundColor: "#eee" },
});
