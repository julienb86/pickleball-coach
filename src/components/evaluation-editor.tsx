import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ExercisePicker } from "@/components/exercise-picker";
import { ScoreBar } from "@/components/skill-scores";
import { Club } from "@/constants/club";
import { CONFIDENCE_LABELS, formatDupr, levelFromDupr, parseDupr, principleLabel, type DuprConfidence } from "@/lib/dupr";
import { LEVELS, PRINCIPLES, principleLevelLabel } from "@/lib/exercise-library";
import {
  usePublishEvaluation,
  useSaveEvaluationDraft,
  type Evaluation,
  type EvaluationDraft,
  type EvaluationItem,
} from "@/lib/queries/evaluations";

function draftOf(evaluation: Evaluation): EvaluationDraft {
  return {
    dupr_estimate: evaluation.dupr_estimate,
    dupr_confidence: evaluation.dupr_confidence,
    global_level: evaluation.global_level,
    summary: evaluation.summary,
    strengths: evaluation.strengths,
    scores: evaluation.evaluation_scores.map(({ skill, score, comment, criteria }) => ({
      skill,
      score,
      comment,
      criteria: criteria ?? [],
    })),
    items: evaluation.evaluation_items,
  };
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
      accessibilityRole="button"
      accessibilityState={{ selected }}>
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

/**
 * The coach corrects the draft (written by Claude or by hand), saves it, then
 * publishes it to the player. Publishing saves first.
 */
export function EvaluationEditor({ evaluation }: { evaluation: Evaluation }) {
  const [draft, setDraft] = useState<EvaluationDraft>(() => draftOf(evaluation));
  const [duprText, setDuprText] = useState(formatDupr(evaluation.dupr_estimate) ?? "");
  const [strengthsText, setStrengthsText] = useState(evaluation.strengths.join("\n"));
  const [dirty, setDirty] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const save = useSaveEvaluationDraft();
  const publish = usePublishEvaluation();

  function change(patch: Partial<EvaluationDraft>) {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setConfirmPublish(false);
  }

  function changeItem(index: number, patch: Partial<EvaluationItem>) {
    change({ items: draft.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  }

  function currentDraft(): EvaluationDraft {
    return {
      ...draft,
      dupr_estimate: parseDupr(duprText),
      strengths: strengthsText.split("\n"),
    };
  }

  const duprInvalid = duprText.trim() !== "" && parseDupr(duprText) === null;
  const busy = save.isPending || publish.isPending;
  const usedSkills = new Set(draft.scores.map((s) => s.skill));
  const tips = draft.items.map((item, index) => ({ item, index })).filter(({ item }) => item.kind === "conseil");
  const exercises = draft.items.map((item, index) => ({ item, index })).filter(({ item }) => item.kind === "exercice");

  async function onSave() {
    await save.mutateAsync({ id: evaluation.id, draft: currentDraft() });
    setDirty(false);
  }

  async function onPublish() {
    if (!confirmPublish) {
      setConfirmPublish(true);
      return;
    }
    setConfirmPublish(false);
    await save.mutateAsync({ id: evaluation.id, draft: currentDraft() });
    setDirty(false);
    await publish.mutateAsync(evaluation.id);
  }

  const error = save.error ?? publish.error;

  return (
    <View style={styles.container}>
      {/* ===== LEVEL ===== */}
      <Text style={styles.sectionTitle}>Niveau</Text>
      <View style={styles.row}>
        <View style={styles.duprBox}>
          <Text style={styles.label}>DUPR estimé</Text>
          <TextInput
            value={duprText}
            onChangeText={(text) => {
              setDuprText(text);
              setDirty(true);
              setConfirmPublish(false);
            }}
            placeholder="ex. 3,5"
            keyboardType="decimal-pad"
            style={[styles.input, styles.duprInput, duprInvalid && styles.inputError]}
          />
        </View>
        {parseDupr(duprText) !== null && (
          <Pressable onPress={() => change({ global_level: levelFromDupr(parseDupr(duprText)!) })}>
            <Text style={styles.link}>Niveau d’après le DUPR</Text>
          </Pressable>
        )}
      </View>
      {duprInvalid && <Text style={styles.error}>DUPR entre 1,0 et 8,0</Text>}
      <View style={styles.chips}>
        {LEVELS.map((l) => (
          <Chip
            key={l.key}
            label={l.label}
            selected={draft.global_level === l.key}
            onPress={() => change({ global_level: draft.global_level === l.key ? null : l.key })}
          />
        ))}
      </View>
      <View style={styles.chips}>
        {(Object.keys(CONFIDENCE_LABELS) as DuprConfidence[]).map((c) => (
          <Chip
            key={c}
            label={CONFIDENCE_LABELS[c]}
            selected={draft.dupr_confidence === c}
            onPress={() => change({ dupr_confidence: draft.dupr_confidence === c ? null : c })}
          />
        ))}
      </View>

      {/* ===== SUMMARY ===== */}
      <Text style={styles.sectionTitle}>Synthèse</Text>
      <TextInput
        value={draft.summary ?? ""}
        onChangeText={(summary) => change({ summary })}
        placeholder="Ce que fait bien le joueur, la priorité de travail…"
        multiline
        style={[styles.input, styles.multiline]}
      />
      <Text style={styles.label}>Points forts (un par ligne)</Text>
      <TextInput
        value={strengthsText}
        onChangeText={(text) => {
          setStrengthsText(text);
          setDirty(true);
          setConfirmPublish(false);
        }}
        multiline
        style={[styles.input, styles.multiline]}
      />

      {/* ===== SCORES ===== */}
      <Text style={styles.sectionTitle}>Notes (1 à 5)</Text>
      {draft.scores.map((s, index) => (
        <View key={s.skill} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{principleLabel(s.skill)}</Text>
            <Pressable onPress={() => change({ scores: draft.scores.filter((_, i) => i !== index) })} hitSlop={8}>
              <Text style={styles.remove}>Retirer</Text>
            </Pressable>
          </View>
          <View style={styles.chips}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Chip
                key={n}
                label={String(n)}
                selected={s.score === n}
                onPress={() =>
                  change({ scores: draft.scores.map((x, i) => (i === index ? { ...x, score: n } : x)) })
                }
              />
            ))}
          </View>
          <TextInput
            value={s.comment ?? ""}
            onChangeText={(comment) =>
              change({ scores: draft.scores.map((x, i) => (i === index ? { ...x, comment } : x)) })
            }
            placeholder="Commentaire"
            multiline
            style={[styles.input, styles.multiline]}
          />
          {s.criteria.map((c) => (
            <View key={c.label} style={styles.criterion}>
              <Text style={styles.criterionLabel}>
                {c.label} · {c.score}/5
              </Text>
              <ScoreBar score={c.score} size="small" />
            </View>
          ))}
        </View>
      ))}
      <View style={styles.chips}>
        {PRINCIPLES.filter((p) => !usedSkills.has(p.key)).map((p) => (
          <Chip
            key={p.key}
            label={`+ ${p.label}`}
            selected={false}
            onPress={() => change({ scores: [...draft.scores, { skill: p.key, score: 3, comment: null, criteria: [] }] })}
          />
        ))}
      </View>

      {/* ===== TIPS ===== */}
      <Text style={styles.sectionTitle}>Conseils</Text>
      {tips.map(({ item, index }) => (
        <View key={index} style={styles.card}>
          <View style={styles.cardHeader}>
            <TextInput
              value={item.title}
              onChangeText={(title) => changeItem(index, { title })}
              placeholder="Titre du conseil"
              style={[styles.input, styles.flex]}
            />
            <Pressable onPress={() => change({ items: draft.items.filter((_, i) => i !== index) })} hitSlop={8}>
              <Text style={styles.remove}>Retirer</Text>
            </Pressable>
          </View>
          <TextInput
            value={item.description ?? ""}
            onChangeText={(description) => changeItem(index, { description })}
            placeholder="Comment faire"
            multiline
            style={[styles.input, styles.multiline]}
          />
        </View>
      ))}
      <Pressable
        style={styles.secondaryButton}
        onPress={() =>
          change({
            items: [
              ...draft.items,
              {
                position: draft.items.length,
                kind: "conseil",
                title: "",
                description: "",
                category: null,
                difficulty: null,
                exercise_id: null,
              },
            ],
          })
        }>
        <Text style={styles.secondaryButtonText}>+ Ajouter un conseil</Text>
      </Pressable>

      {/* ===== EXERCISES ===== */}
      <Text style={styles.sectionTitle}>Exercices</Text>
      {exercises.map(({ item, index }) => (
        <View key={index} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, styles.flex]}>{item.title}</Text>
            <Pressable onPress={() => change({ items: draft.items.filter((_, i) => i !== index) })} hitSlop={8}>
              <Text style={styles.remove}>Retirer</Text>
            </Pressable>
          </View>
          <Text style={styles.tag}>{principleLevelLabel(item.category, item.difficulty)}</Text>
          <TextInput
            value={item.description ?? ""}
            onChangeText={(description) => changeItem(index, { description })}
            multiline
            style={[styles.input, styles.multiline]}
          />
        </View>
      ))}
      <Pressable style={styles.secondaryButton} onPress={() => setPickerOpen(true)}>
        <Text style={styles.secondaryButtonText}>+ Ajouter depuis la bibliothèque</Text>
      </Pressable>
      {/* Mounted only while open, so each opening starts with nothing ticked. */}
      {pickerOpen && (
      <ExercisePicker
        title="Exercices recommandés"
        alreadyInProgram={new Set(exercises.map(({ item }) => item.exercise_id).filter((id): id is string => !!id))}
        confirmLabel={(count) => `Ajouter ${count} exercice${count > 1 ? "s" : ""}`}
        pending={false}
        error={null}
        onClose={() => setPickerOpen(false)}
        onConfirm={(picked) => {
          change({
            items: [
              ...draft.items,
              ...picked.map((e, i) => ({
                position: draft.items.length + i,
                kind: "exercice" as const,
                title: e.title,
                description: e.description,
                category: e.category,
                difficulty: e.difficulty,
                exercise_id: e.id,
              })),
            ],
          });
          setPickerOpen(false);
        }}
      />
      )}

      {/* ===== ACTIONS ===== */}
      <View style={styles.actions}>
        {error && <Text style={styles.error}>{error.message}</Text>}
        {publish.isSuccess && <Text style={styles.success}>Évaluation envoyée au joueur ✅</Text>}
        <Pressable
          style={[styles.secondaryButton, (!dirty || busy || duprInvalid) && styles.disabled]}
          disabled={!dirty || busy || duprInvalid}
          onPress={() => onSave().catch(() => {})}>
          {save.isPending && !publish.isPending ? (
            <ActivityIndicator color={Club.red} />
          ) : (
            <Text style={styles.secondaryButtonText}>{dirty ? "Enregistrer le brouillon" : "Brouillon enregistré"}</Text>
          )}
        </Pressable>
        <Pressable
          style={[styles.primaryButton, (busy || duprInvalid) && styles.disabled]}
          disabled={busy || duprInvalid}
          onPress={() => onPublish().catch(() => {})}>
          {publish.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>
              {confirmPublish ? "Confirmer l’envoi au joueur" : "Publier au joueur"}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  sectionTitle: { fontSize: 19, fontWeight: "700", marginTop: 8, color: Club.black },
  label: { color: "#555", fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 16 },
  duprBox: { gap: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#d0d4db",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
    backgroundColor: "#fff",
  },
  inputError: { borderColor: "#c0392b" },
  duprInput: { width: 100, fontSize: 20, fontWeight: "700" },
  multiline: { minHeight: 70, textAlignVertical: "top" },
  flex: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: "#d0d4db",
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#fff",
  },
  chipOn: { borderColor: Club.red, backgroundColor: Club.red },
  chipText: { color: "#333", fontWeight: "600" },
  chipTextOn: { color: "#fff" },
  card: { borderWidth: 1, borderColor: "#e2e5eb", borderRadius: 10, padding: 12, gap: 8 },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  tag: { color: Club.redDark, fontSize: 13, fontWeight: "600" },
  remove: { color: "#c0392b", fontWeight: "600" },
  criterion: { gap: 3 },
  criterionLabel: { color: "#555", fontSize: 13 },
  link: { color: Club.red, fontWeight: "600", paddingBottom: 10 },
  actions: { gap: 10, marginTop: 16 },
  primaryButton: { backgroundColor: Club.red, borderRadius: 8, padding: 14, alignItems: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  secondaryButton: {
    borderWidth: 1,
    borderColor: Club.red,
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
  },
  secondaryButtonText: { color: Club.red, fontSize: 15, fontWeight: "600" },
  disabled: { opacity: 0.5 },
  error: { color: "#c0392b" },
  success: { color: "#1e8e5a", fontWeight: "600" },
});
