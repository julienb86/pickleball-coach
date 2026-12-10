import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";

import { EvaluationEditor } from "@/components/evaluation-editor";
import { EvaluationView } from "@/components/evaluation-view";
import { Club } from "@/constants/club";
import { useAuth } from "@/hooks/use-auth";
import { formatShortDate, toISODate } from "@/lib/dates";
import { principleLabel } from "@/lib/dupr";
import {
  ANALYSIS_STALE_MS,
  STATUS_COLORS,
  STATUS_LABELS,
  useAnalyzeEvaluation,
  useDeleteEvaluation,
  useEvaluation,
  usePlayers,
  type Evaluation,
} from "@/lib/queries/evaluations";

const dateOf = (timestamp: string) => formatShortDate(toISODate(new Date(timestamp)));

export default function EvaluationScreen() {
  const { id, startError } = useLocalSearchParams<{ id: string; startError?: string }>();
  const { session, profile, loading } = useAuth();
  const evaluation = useEvaluation(id);

  if (loading) return <Centered><ActivityIndicator /></Centered>;
  if (!session || !profile?.approved) return <Redirect href="/" />;

  if (evaluation.isPending) return <Centered><ActivityIndicator /></Centered>;
  if (evaluation.isError) {
    return (
      <Centered>
        <Text style={styles.error}>Évaluation introuvable ou pas encore publiée.</Text>
      </Centered>
    );
  }

  const data = evaluation.data;
  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {profile.role === "coach" ? (
        <CoachEvaluation evaluation={data} startError={startError} />
      ) : (
        <>
          <Text style={styles.title}>
            {data.source === "manual" ? "Évaluation du coach" : principleLabel(data.drill_type)}
          </Text>
          <Text style={styles.muted}>{dateOf(data.published_at ?? data.created_at)}</Text>
          <EvaluationView evaluation={data} />
        </>
      )}
    </ScrollView>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={styles.centered}>{children}</View>;
}

function CoachEvaluation({ evaluation, startError }: { evaluation: Evaluation; startError?: string }) {
  const players = usePlayers();
  const analyze = useAnalyzeEvaluation();
  const remove = useDeleteEvaluation();
  const [confirmRerun, setConfirmRerun] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [preview, setPreview] = useState(false);

  const player = players.data?.find((p) => p.id === evaluation.player_id);
  const { status } = evaluation;
  // The clock, refreshed while an analysis runs, to notice one that was cut off.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (status !== "analyzing") return;
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [status]);
  const stale = status === "analyzing" && now - new Date(evaluation.updated_at).getTime() > ANALYSIS_STALE_MS;
  const isFixture = evaluation.ai_model === "fixture";
  const canAnalyze = evaluation.source === "drill" && evaluation.frame_paths.length > 0 && status !== "published";
  const firstRun = status === "uploading" || (status === "failed" && !evaluation.ai_model);

  function runAnalysis() {
    // Every new analysis costs money: a second one needs a second tap.
    if (!firstRun && !confirmRerun) {
      setConfirmRerun(true);
      return;
    }
    setConfirmRerun(false);
    analyze.mutate({ id: evaluation.id, force: !firstRun });
  }

  function deleteEvaluation() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    remove.mutate(
      { id: evaluation.id, framePaths: evaluation.frame_paths },
      { onSuccess: () => router.back() },
    );
  }

  return (
    <View style={styles.coach}>
      {/* ===== HEADER ===== */}
      <View style={styles.header}>
        <Text style={styles.title}>{player?.full_name?.trim() || "Joueur"}</Text>
        <Text style={styles.muted}>
          {evaluation.source === "manual" ? "Saisie manuelle" : `Exercice : ${principleLabel(evaluation.drill_type)}`}
          {" · "}
          {dateOf(evaluation.created_at)}
          {evaluation.video_duration_s ? ` · vidéo ${Math.round(evaluation.video_duration_s)} s` : ""}
        </Text>
        <Text style={[styles.status, { color: STATUS_COLORS[status] }]}>{STATUS_LABELS[status]}</Text>
        {!!evaluation.context_notes && <Text style={styles.notes}>👀 {evaluation.context_notes}</Text>}
      </View>

      {/* ===== ANALYSIS STATE ===== */}
      {status === "analyzing" && !stale && (
        <View style={styles.banner}>
          <ActivityIndicator color={Club.red} />
          <Text style={styles.bannerText}>
            Claude analyse {evaluation.frame_paths.length} images… En général 1 à 3 minutes. Vous pouvez quitter cet
            écran.
          </Text>
        </View>
      )}
      {stale && (
        <View style={[styles.banner, styles.bannerWarning]}>
          <Text style={styles.bannerText}>L’analyse ne répond plus (coupée par le serveur). Relancez-la.</Text>
        </View>
      )}
      {status === "uploading" && (
        <View style={[styles.banner, styles.bannerWarning]}>
          <Text style={styles.bannerText}>
            {startError
              ? `L’analyse n’a pas pu démarrer : ${startError}`
              : "L’analyse n’a pas encore démarré."}
          </Text>
        </View>
      )}
      {status === "failed" && (
        <View style={[styles.banner, styles.bannerError]}>
          <Text style={styles.bannerText}>Échec : {evaluation.error ?? "erreur inconnue"}</Text>
        </View>
      )}
      {status === "draft" && evaluation.ai_model && (
        <View style={[styles.banner, isFixture && styles.bannerWarning]}>
          <Text style={styles.bannerText}>
            {isFixture
              ? "⚠️ Résultat fictif (mode test, sans clé API Claude) : ne pas publier."
              : `Brouillon proposé par Claude (${evaluation.ai_model}${
                  evaluation.ai_cost_usd !== null ? `, ${evaluation.ai_cost_usd.toFixed(2)} $` : ""
                }). Relisez et corrigez avant de publier.`}
          </Text>
        </View>
      )}
      {analyze.error && <Text style={styles.error}>{analyze.error.message}</Text>}
      {canAnalyze && (status === "uploading" || status === "failed" || status === "draft" || stale) && (
        <Pressable
          style={[firstRun ? styles.primaryButton : styles.secondaryButton, analyze.isPending && styles.disabled]}
          disabled={analyze.isPending}
          onPress={runAnalysis}>
          {analyze.isPending ? (
            <ActivityIndicator color={firstRun ? "#fff" : Club.red} />
          ) : (
            <Text style={firstRun ? styles.primaryButtonText : styles.secondaryButtonText}>
              {firstRun
                ? "Lancer l’analyse"
                : confirmRerun
                  ? "Confirmer : nouvelle analyse payante (~0,50 $)"
                  : "Relancer l’analyse"}
            </Text>
          )}
        </Pressable>
      )}

      {/* ===== CONTENT ===== */}
      {status === "draft" && (
        <>
          <View style={styles.tabs}>
            {(
              [
                [false, "Modifier"],
                [true, "Aperçu joueur"],
              ] as const
            ).map(([value, label]) => (
              <Pressable
                key={label}
                style={[styles.tab, preview === value && styles.tabOn]}
                onPress={() => setPreview(value)}>
                <Text style={[styles.tabText, preview === value && styles.tabTextOn]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {preview ? (
            <EvaluationView evaluation={evaluation} />
          ) : (
            // Reloaded from the server after each save or new analysis.
            <EvaluationEditor key={`${evaluation.id}-${evaluation.updated_at}`} evaluation={evaluation} />
          )}
        </>
      )}
      {status === "published" && (
        <>
          <Text style={styles.published}>
            ✅ Publiée le {dateOf(evaluation.published_at ?? evaluation.updated_at)} : le joueur la voit dans « Mon
            progrès ».
          </Text>
          <EvaluationView evaluation={evaluation} />
        </>
      )}

      {/* ===== DELETE ===== */}
      {remove.error && <Text style={styles.error}>{remove.error.message}</Text>}
      <Pressable style={styles.deleteButton} onPress={deleteEvaluation} disabled={remove.isPending}>
        <Text style={styles.deleteText}>
          {confirmDelete ? "Confirmer la suppression définitive" : "Supprimer l’évaluation"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 48 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  coach: { gap: 14 },
  header: { gap: 3 },
  title: { fontSize: 24, fontWeight: "700" },
  muted: { color: "#666" },
  status: { fontWeight: "700" },
  notes: { color: "#444", marginTop: 4 },
  error: { color: "#c0392b" },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Club.redLight,
    borderRadius: 10,
    padding: 12,
  },
  bannerWarning: { backgroundColor: "#fff4e0" },
  bannerError: { backgroundColor: "#fdecea" },
  bannerText: { flex: 1, color: "#333", lineHeight: 20 },
  tabs: { flexDirection: "row", borderWidth: 1, borderColor: Club.red, borderRadius: 8, overflow: "hidden" },
  tab: { flex: 1, padding: 10, alignItems: "center" },
  tabOn: { backgroundColor: Club.red },
  tabText: { color: Club.red, fontWeight: "600" },
  tabTextOn: { color: "#fff" },
  published: { color: "#1e8e5a", fontWeight: "600" },
  primaryButton: { backgroundColor: Club.red, borderRadius: 8, padding: 14, alignItems: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  secondaryButton: { borderWidth: 1, borderColor: Club.red, borderRadius: 8, padding: 12, alignItems: "center" },
  secondaryButtonText: { color: Club.red, fontSize: 15, fontWeight: "600" },
  disabled: { opacity: 0.5 },
  deleteButton: { marginTop: 24, alignItems: "center", padding: 12 },
  deleteText: { color: "#c0392b", fontWeight: "600" },
});
