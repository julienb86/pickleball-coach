import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { router } from "expo-router";

import { Avatar } from "@/components/avatar";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ListGroup, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { Palette } from "@/constants/theme";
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
  const all = evaluations.data ?? [];
  const list = all.filter((e) => !statuses || statuses.includes(e.status));

  return (
    <Screen
      title="Évaluations vidéo"
      description="Filmez un joueur sur un exercice (dinks, drives…) : Claude propose une évaluation que vous relisez avant de l’envoyer au joueur."
      refreshing={evaluations.isRefetching}
      onRefresh={() => {
        evaluations.refetch();
        players.refetch();
      }}>
      <Button label="Nouvelle évaluation" icon="add" onPress={() => router.push("/evaluation/new")} />

      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const selected = f.key === filter;
          return (
            <Chip
              key={f.key}
              label={f.label}
              count={all.filter((e) => f.statuses.includes(e.status)).length}
              selected={selected}
              onPress={() => setFilter(selected ? null : f.key)}
            />
          );
        })}
      </View>

      {evaluations.isPending && <ActivityIndicator color={Palette.inkSecondary} />}
      {evaluations.isError && <AppText tone="danger">{evaluations.error.message}</AppText>}

      {evaluations.isSuccess && list.length === 0 && (
        filter ? (
          <AppText tone="secondary">Aucune évaluation dans ce filtre.</AppText>
        ) : (
          <EmptyState
            icon="video"
            title="Pas encore d’évaluation"
            description="Filmez un joueur sur un exercice pour lancer la première."
          />
        )
      )}

      <ListGroup>
        {list.map((e) => {
          const player = playerOf.get(e.player_id);
          const dupr = formatDupr(e.dupr_estimate);
          const what = e.source === "manual" ? "Saisie manuelle" : principleLabel(e.drill_type);
          return (
            <ListRow
              key={e.id}
              title={player?.full_name?.trim() || "Joueur"}
              subtitle={`${what}, ${formatShortDate(toISODate(new Date(e.created_at)))}`}
              detail={<StatusLabel status={e.status} />}
              leading={player ? <Avatar owner={player} size={40} /> : <View style={styles.avatarPlaceholder} />}
              trailing={
                dupr ? (
                  <View style={styles.dupr}>
                    <AppText variant="bodyStrong" numeric>
                      {dupr}
                    </AppText>
                    <AppText variant="caption" tone="secondary">
                      DUPR
                    </AppText>
                  </View>
                ) : undefined
              }
              onPress={() => router.push(`/evaluation/${e.id}`)}
            />
          );
        })}
      </ListGroup>
    </Screen>
  );
}

/** The status color goes on a dot: orange text on white would be too faint to read. */
function StatusLabel({ status }: { status: EvaluationStatus }) {
  return (
    <View style={styles.status}>
      <View style={[styles.dot, { backgroundColor: STATUS_COLORS[status] }]} />
      <AppText variant="caption" tone="secondary">
        {STATUS_LABELS[status]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  avatarPlaceholder: { width: 40, height: 40, borderRadius: 20, backgroundColor: Palette.fill },
  dupr: { alignItems: "flex-end" },
  status: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
