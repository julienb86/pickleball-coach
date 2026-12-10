import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { ExercisePicker } from "@/components/exercise-picker";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { ListGroup, ListRow } from "@/components/ui/list";
import { ModalScreen } from "@/components/ui/modal-screen";
import { Notice } from "@/components/ui/notice";
import { Palette } from "@/constants/theme";
import { useAuth } from "@/hooks/use-auth";
import { formatSessionLabel, slotsOn, toISODate, upcomingSessionDates } from "@/lib/dates";
import type { LibraryExercise } from "@/lib/queries/exercises";
import { useCreateSessionWithExercises } from "@/lib/queries/program";
import { personName, sessionFor, useCalendar, type SlotRef } from "@/lib/queries/sessions";

/** How many upcoming session days (Mondays and Wednesdays) the coach can choose from. */
const DAYS_SHOWN = 8;

/** Tick exercises first, then pick the date: the session is created with them. */
export function CreateSessionButton() {
  const [step, setStep] = useState<"idle" | "exercises" | "date">("idle");
  const [exercises, setExercises] = useState<LibraryExercise[]>([]);
  const [created, setCreated] = useState<(SlotRef & { count: number }) | null>(null);

  function start() {
    setCreated(null);
    setExercises([]);
    setStep("exercises");
  }

  return (
    <View style={styles.container}>
      <Button label="Créer une séance avec des exercices" icon="newSession" onPress={start} />

      {created && (
        <Notice tone="success">
          Séance du {formatSessionLabel(created.date, created.slot)} : {created.count} exercice
          {created.count > 1 ? "s ajoutés" : " ajouté"}. Retrouvez-la dans le Calendrier.
        </Notice>
      )}

      {step === "exercises" && (
        <ExercisePicker
          title="Nouvelle séance : cochez les exercices"
          initialSelected={exercises}
          confirmLabel={(count) => `Choisir la date (${count} exercice${count > 1 ? "s" : ""})`}
          pending={false}
          error={null}
          onClose={() => setStep("idle")}
          onConfirm={(list) => {
            setExercises(list);
            setStep("date");
          }}
        />
      )}

      {step === "date" && (
        <DatePicker
          exercises={exercises}
          onBack={() => setStep("exercises")}
          onCreated={(ref) => {
            setCreated({ ...ref, count: exercises.length });
            setStep("idle");
          }}
        />
      )}
    </View>
  );
}

function DatePicker({
  exercises,
  onBack,
  onCreated,
}: {
  exercises: LibraryExercise[];
  onBack: () => void;
  onCreated: (ref: SlotRef) => void;
}) {
  const myId = useAuth().session?.user.id;
  const calendar = useCalendar();
  const create = useCreateSessionWithExercises();
  // One row per session: Monday's, then each Wednesday slot.
  const refs: SlotRef[] = upcomingSessionDates(toISODate(new Date()), DAYS_SHOWN).flatMap((date) =>
    slotsOn(date).map((slot) => ({ date, slot: slot.key })),
  );
  const count = exercises.length;

  return (
    <ModalScreen title="Choisissez la séance" closeLabel="Retour" onClose={onBack} closeDisabled={create.isPending}>
      <AppText variant="secondary" tone="secondary">
        {count} exercice{count > 1 ? "s sélectionnés" : " sélectionné"}. Touchez une séance pour y ajouter ces
        exercices.
      </AppText>

      {calendar.isPending && <ActivityIndicator color={Palette.inkSecondary} />}
      {calendar.isError && <Notice tone="danger">{calendar.error.message}</Notice>}
      {create.isError && <Notice tone="danger">{create.error.message}</Notice>}

      {calendar.isSuccess && (
        <ListGroup>
          {refs.map(({ date, slot }) => {
            const session = sessionFor(calendar.data, date, slot);
            const mine = !!myId && session?.coach_id === myId;
            const taken = !!session?.coach_id && !mine;
            const coach = calendar.data.people.find((p) => p.id === session?.coach_id);
            const status = mine
              ? "Votre séance : les exercices s’ajoutent à la suite du programme"
              : taken
                ? `Coach : ${personName(coach)}`
                : "Libre : vous en serez le coach";
            const busy = create.isPending && create.variables?.date === date && create.variables?.slot === slot;

            return (
              <ListRow
                key={`${date}-${slot}`}
                title={formatSessionLabel(date, slot)}
                subtitle={status}
                disabled={taken}
                trailing={busy ? <ActivityIndicator color={Palette.inkSecondary} /> : undefined}
                // Ignored while a session is being created, without dimming the whole list.
                onPress={() =>
                  !create.isPending &&
                  create.mutate({ date, slot, exercises, myId }, { onSuccess: () => onCreated({ date, slot }) })
                }
              />
            );
          })}
        </ListGroup>
      )}
    </ModalScreen>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
});
