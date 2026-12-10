import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { CreateSessionButton } from "@/components/create-session";
import { ExerciseBrowser, type Shelf } from "@/components/exercise-browser";
import { ExerciseForm } from "@/components/exercise-form";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Screen } from "@/components/ui/screen";
import { Palette, Radius } from "@/constants/theme";
import {
  useCreateExercise,
  useDeleteExercise,
  useUpdateExercise,
  type LibraryExercise,
} from "@/lib/queries/exercises";

const SHARED_NOTE = "Modifie la bibliothèque pour tous les coachs. Les séances déjà construites ne changent pas.";

/** The library shared by all coaches: browse, add, edit, delete. */
export default function ExercisesScreen() {
  return (
    <Screen title="Exercices" description="La bibliothèque commune à tous les coachs.">
      <CreateSessionButton />
      <ExerciseBrowser>
        {(exercises, shelf) => <ShelfList key={shelf.label} exercises={exercises} shelf={shelf} />}
      </ExerciseBrowser>
    </Screen>
  );
}

function ShelfList({ exercises, shelf }: { exercises: LibraryExercise[]; shelf: Shelf }) {
  const create = useCreateExercise();
  const [adding, setAdding] = useState(false);

  return (
    <>
      {exercises.length === 0 && (
        <AppText variant="secondary" tone="secondary">
          Aucun exercice pour l’instant.
        </AppText>
      )}
      {exercises.length > 0 && (
        <View style={styles.group}>
          {exercises.map((exercise, index) => (
            <LibraryItem key={exercise.id} exercise={exercise} divided={index > 0} />
          ))}
        </View>
      )}

      {adding ? (
        <View style={styles.form}>
          <ExerciseForm
            submitLabel="Ajouter l’exercice"
            note={`Nouvel exercice dans « ${shelf.label} », visible par tous les coachs.`}
            pending={create.isPending}
            error={create.error}
            onCancel={() => setAdding(false)}
            onSubmit={(text) =>
              create.mutate(
                {
                  ...text,
                  category: shelf.principle,
                  difficulty: shelf.level,
                  position: Math.max(0, ...exercises.map((e) => e.position)) + 1,
                },
                { onSuccess: () => setAdding(false) },
              )
            }
          />
        </View>
      ) : (
        <Button label="Ajouter un exercice" variant="secondary" icon="add" onPress={() => setAdding(true)} />
      )}
    </>
  );
}

function LibraryItem({ exercise, divided }: { exercise: LibraryExercise; divided: boolean }) {
  const update = useUpdateExercise();
  const remove = useDeleteExercise();
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");

  return (
    <View style={[styles.item, divided && styles.divided]}>
      {mode === "edit" ? (
        <ExerciseForm
          initial={{ title: exercise.title, description: exercise.description ?? "" }}
          submitLabel="Enregistrer"
          note={SHARED_NOTE}
          pending={update.isPending}
          error={update.error}
          onCancel={() => setMode("view")}
          onSubmit={(text) => update.mutate({ id: exercise.id, ...text }, { onSuccess: () => setMode("view") })}
        />
      ) : (
        <>
          <AppText variant="bodyStrong">{exercise.title}</AppText>
          {!!exercise.description && <AppText variant="secondary">{exercise.description}</AppText>}

          {mode === "delete" ? (
            <Confirm
              message="Supprimer cet exercice de la bibliothèque pour tous les coachs ? Les séances déjà construites le gardent."
              confirmLabel="Supprimer l’exercice"
              pending={remove.isPending}
              error={remove.error}
              onCancel={() => setMode("view")}
              onConfirm={() => remove.mutate(exercise.id)}
            />
          ) : (
            <View style={styles.actions}>
              <Button label="Modifier" variant="quiet" size="compact" icon="edit" onPress={() => setMode("edit")} />
              <Button
                label="Supprimer"
                variant="quietDanger"
                size="compact"
                icon="delete"
                onPress={() => setMode("delete")}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: Palette.surface, borderRadius: Radius.group, overflow: "hidden" },
  item: { padding: 16, gap: 6 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.line },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 4, marginTop: 2 },
  form: { backgroundColor: Palette.surface, borderRadius: Radius.group, padding: 16 },
});
