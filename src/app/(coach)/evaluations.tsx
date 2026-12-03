import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { Avatar } from "@/components/avatar";
import { Club } from "@/constants/club";
import { formatShortDate, toISODate } from "@/lib/dates";
import { formatDupr, principleLabel } from "@/lib/dupr";
import {
  STATUS_COLORS,
  STATUS_LABELS,
  useEvaluations,
  usePlayers,
  type EvaluationStatus,
} from "@/lib/queries/evaluations";

const FILTERS: { key: string; label: string; statuses: EvaluationStatus[] }[] = [
  { key: "review", label: "À relire", statuses: ["draft"] },
  { key: "working", label: "En cours", statuses: ["uploading", "analyzing"] },
  { key: "published", label: "Publiées", statuses: ["published"] },
  { key: "failed", label: "Échecs", statuses: ["failed"] },
];

export default function CoachEvaluationsScreen() {
  const [filter, setFilter] = useState<string | null>(null);
  const evaluations = useEvaluations();
  const players = usePlayers();
  const playerOf = new Map((players.data ?? []).map((p) => [p.id, p]));

  const statuses = FILTERS.find((f) => f.key === filter)?.statuses;
  const list = (evaluations.data ?? []).filter((e) => !statuses || statuses.includes(e.status));

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={evaluations.isRefetching}
          onRefresh={() => {
            evaluations.refetch();
            players.refetch();
          }}
        />
      }>
      <Text style={styles.title}>Évaluations vidéo</Text>
      <Text style={styles.muted}>
        Filmez un joueur sur un exercice (dinks, drives…) : Claude propose une évaluation que vous relisez avant de
        l’envoyer au joueur.
      </Text>

      <Pressable style={styles.primaryButton} onPress={() => router.push("/evaluation/new")}>
        <Text style={styles.primaryButtonText}>🎥 Nouvelle évaluation</Text>
      </Pressable>

      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const selected = f.key === filter;
          const count = (evaluations.data ?? []).filter((e) => f.statuses.includes(e.status)).length;
          return (
            <Pressable
              key={f.key}
              style={[styles.filter, selected && styles.filterOn]}
              onPress={() => setFilter(selected ? null : f.key)}>
              <Text style={[styles.filterText, selected && styles.filterTextOn]}>
                {f.label} ({count})
              </Text>
            </Pressable>
          );
        })}
      </View>

      {evaluations.isPending && <ActivityIndicator />}
      {evaluations.isError && <Text style={styles.error}>{evaluations.error.message}</Text>}
      {evaluations.isSuccess && list.length === 0 && <Text style={styles.muted}>Aucune évaluation.</Text>}

      {list.map((e) => {
        const player = playerOf.get(e.player_id);
        const dupr = formatDupr(e.dupr_estimate);
        return (
          <Pressable key={e.id} style={styles.row} onPress={() => router.push(`/evaluation/${e.id}`)}>
            {player ? <Avatar owner={player} size={40} /> : <View style={styles.avatarPlaceholder} />}
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{player?.full_name?.trim() || "Joueur"}</Text>
              <Text style={styles.muted}>
                {e.source === "manual" ? "Saisie manuelle" : principleLabel(e.drill_type)} ·{" "}
                {formatShortDate(toISODate(new Date(e.created_at)))}
                {dupr ? ` · DUPR ${dupr}` : ""}
              </Text>
              <Text style={[styles.status, { color: STATUS_COLORS[e.status] }]}>{STATUS_LABELS[e.status]}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700" },
  muted: { color: "#666" },
  error: { color: "#c0392b" },
  primaryButton: { backgroundColor: Club.red, borderRadius: 8, padding: 14, alignItems: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filter: { borderWidth: 1, borderColor: "#d0d4db", borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  filterOn: { backgroundColor: Club.red, borderColor: Club.red },
  filterText: { fontWeight: "600", color: "#333" },
  filterTextOn: { color: "#fff" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#e2e5eb",
    borderRadius: 10,
    padding: 12,
  },
  avatarPlaceholder: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#eee" },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: "700" },
  status: { fontWeight: "600", fontSize: 13 },
  chevron: { fontSize: 24, color: "#aaa" },
});
