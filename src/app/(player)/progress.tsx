import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { EvaluationView } from "@/components/evaluation-view";
import { Club } from "@/constants/club";
import { formatShortDate, toISODate } from "@/lib/dates";
import { formatDupr, principleLabel } from "@/lib/dupr";
import { useMyEvaluations, type Evaluation } from "@/lib/queries/evaluations";

const dateOf = (e: Evaluation) => formatShortDate(toISODate(new Date(e.published_at ?? e.created_at)));
const titleOf = (e: Evaluation) => (e.source === "manual" ? "Évaluation du coach" : principleLabel(e.drill_type));

export default function PlayerProgressScreen() {
  const evaluations = useMyEvaluations();
  const [latest, ...older] = evaluations.data ?? [];

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={evaluations.isRefetching} onRefresh={() => {
            evaluations.refetch();
          }} />
      }>
      <Text style={styles.title}>Mon progrès</Text>

      {evaluations.isPending && <ActivityIndicator />}
      {evaluations.isError && <Text style={styles.error}>{evaluations.error.message}</Text>}

      {evaluations.isSuccess && !latest && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Pas encore d’évaluation</Text>
          <Text style={styles.muted}>
            Demande à ton coach de te filmer sur un exercice (dinks, drives…). Tu recevras ici ton niveau, tes notes,
            des conseils et des exercices adaptés.
          </Text>
        </View>
      )}

      {latest && (
        <>
          <View style={styles.latestHeader}>
            <Text style={styles.sectionTitle}>Dernière évaluation</Text>
            <Text style={styles.muted}>
              {titleOf(latest)} · {dateOf(latest)}
            </Text>
          </View>
          <EvaluationView evaluation={latest} />
        </>
      )}

      {older.length > 0 && (
        <View style={styles.history}>
          <Text style={styles.sectionTitle}>Historique</Text>
          {older.map((e) => {
            const dupr = formatDupr(e.dupr_estimate);
            return (
              <Pressable key={e.id} style={styles.row} onPress={() => router.push(`/evaluation/${e.id}`)}>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{titleOf(e)}</Text>
                  <Text style={styles.muted}>
                    {dateOf(e)}
                    {dupr ? ` · DUPR ${dupr}` : ""}
                    {e.evaluation_scores[0] ? ` · ${e.evaluation_scores[0].score}/5` : ""}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: "700" },
  sectionTitle: { fontSize: 20, fontWeight: "700", color: Club.black },
  muted: { color: "#666" },
  error: { color: "#c0392b" },
  empty: { backgroundColor: "#f7f7f8", borderRadius: 12, padding: 16, gap: 6 },
  emptyTitle: { fontSize: 17, fontWeight: "700" },
  latestHeader: { gap: 2 },
  history: { gap: 10, marginTop: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e5eb",
    borderRadius: 10,
    padding: 12,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: "700" },
  chevron: { fontSize: 24, color: "#aaa" },
});
