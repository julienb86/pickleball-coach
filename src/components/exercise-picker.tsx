import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ExerciseBrowser } from "@/components/exercise-browser";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ModalScreen } from "@/components/ui/modal-screen";
import { Notice } from "@/components/ui/notice";
import { MinTouchSize, Palette, Radius } from "@/constants/theme";
import type { LibraryExercise } from "@/lib/queries/exercises";

const NONE = new Set<string>();

/**
 * Full-screen picker: tick exercises across any principles and levels, then
 * add them all at once, in the order they were ticked. Mount it to open it.
 */
export function ExercisePicker({
  title,
  alreadyInProgram = NONE,
  initialSelected = [],
  confirmLabel = (count) => `Ajouter ${count} exercice${count > 1 ? "s" : ""} à la séance`,
  pending,
  error,
  onClose,
  onConfirm,
}: {
  title: string;
  /** Library ids already in the session, flagged so they are not added twice by mistake. */
  alreadyInProgram?: Set<string>;
  initialSelected?: LibraryExercise[];
  confirmLabel?: (count: number) => string;
  pending: boolean;
  error: Error | null;
  onClose: () => void;
  onConfirm: (exercises: LibraryExercise[]) => void;
}) {
  const [selected, setSelected] = useState<LibraryExercise[]>(initialSelected);

  function toggle(exercise: LibraryExercise) {
    setSelected((current) =>
      current.some((e) => e.id === exercise.id)
        ? current.filter((e) => e.id !== exercise.id)
        : [...current, exercise],
    );
  }

  const count = selected.length;

  return (
    <ModalScreen
      title={title}
      onClose={onClose}
      closeDisabled={pending}
      footer={
        <>
          {error && <Notice tone="danger">{error.message}</Notice>}
          <Button
            label={count === 0 ? "Cochez des exercices" : confirmLabel(count)}
            disabled={count === 0}
            loading={pending}
            onPress={() => onConfirm(selected)}
          />
        </>
      }>
      <ExerciseBrowser>
        {(exercises) =>
          exercises.length === 0 ? (
            <AppText variant="secondary" tone="secondary">
              Aucun exercice pour l’instant.
            </AppText>
          ) : (
            <View style={styles.group}>
              {exercises.map((exercise, index) => {
                const checked = selected.some((e) => e.id === exercise.id);
                return (
                  <Pressable
                    key={exercise.id}
                    style={({ pressed }) => [styles.row, index > 0 && styles.divided, pressed && styles.pressed]}
                    onPress={() => toggle(exercise)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}>
                    <View style={[styles.box, checked && styles.boxChecked]}>
                      {checked && <Icon name="check" size={16} color={Palette.onAccent} />}
                    </View>
                    <View style={styles.text}>
                      <AppText variant="bodyStrong">{exercise.title}</AppText>
                      {!!exercise.description && (
                        <AppText variant="secondary" tone="secondary" numberOfLines={2}>
                          {exercise.description}
                        </AppText>
                      )}
                      {alreadyInProgram.has(exercise.id) && (
                        <AppText variant="caption" tone="accent">
                          Déjà dans la séance
                        </AppText>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )
        }
      </ExerciseBrowser>
    </ModalScreen>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: Palette.surface, borderRadius: Radius.group, overflow: "hidden" },
  row: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    minHeight: MinTouchSize + 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.line },
  pressed: { backgroundColor: Palette.fill },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Palette.inkTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  boxChecked: { backgroundColor: Palette.accent, borderColor: Palette.accent },
  text: { flex: 1, gap: 2 },
});
