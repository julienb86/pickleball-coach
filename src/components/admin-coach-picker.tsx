import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Inset } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Confirm } from "@/components/ui/confirm";
import { Notice } from "@/components/ui/notice";
import { Palette } from "@/constants/theme";
import { useIsAdmin } from "@/lib/queries/accounts";
import {
  personName,
  sessionFor,
  useAssignSession,
  type CalendarData,
  type Person,
} from "@/lib/queries/sessions";

/**
 * Administrator only (renders nothing for anyone else): chooses the coach of
 * an upcoming session. Replacing or removing a coach asks for a second tap,
 * rather than Alert.alert, which does nothing on the web.
 */
export function AdminCoachPicker({ data, date, slot }: { data: CalendarData; date: string; slot: string }) {
  const { data: isAdmin } = useIsAdmin();
  const assign = useAssignSession();
  const [open, setOpen] = useState(false);
  // undefined = nothing to confirm; null = "no coach" chosen.
  const [pending, setPending] = useState<Person | null | undefined>(undefined);

  if (!isAdmin) return null;

  const currentId = sessionFor(data, date, slot)?.coach_id ?? null;
  const current = data.people.find((p) => p.id === currentId);
  const coaches = data.people
    .filter((p) => p.role === "coach")
    .sort((a, b) => personName(a).localeCompare(personName(b), "fr"));

  function save(coach: Person | null) {
    assign.mutate(
      { date, slot, coachId: coach?.id ?? null },
      {
        onSuccess: () => {
          setPending(undefined);
          setOpen(false);
        },
      },
    );
  }

  function choose(coach: Person | null) {
    if ((coach?.id ?? null) === currentId) return;
    if (currentId) setPending(coach);
    else save(coach);
  }

  function close() {
    setOpen(false);
    setPending(undefined);
    assign.reset();
  }

  if (!open) {
    return (
      <Button
        label={currentId ? "Changer le coach (admin)" : "Positionner un coach (admin)"}
        variant="quiet"
        size="compact"
        icon="coach"
        onPress={() => setOpen(true)}
        style={styles.start}
      />
    );
  }

  return (
    <Inset>
      <View style={styles.heading}>
        <AppText variant="bodyStrong" style={styles.flex}>
          Coach de cette séance
        </AppText>
        <Button label="Fermer" variant="quiet" size="compact" onPress={close} disabled={assign.isPending} />
      </View>

      {pending !== undefined ? (
        <Confirm
          message={
            pending
              ? `Remplacer ${personName(current)} par ${personName(pending)} ?`
              : `Retirer ${personName(current)} de cette séance ?`
          }
          confirmLabel={pending ? "Remplacer" : "Retirer"}
          destructive={!pending}
          pending={assign.isPending}
          error={assign.error}
          onCancel={() => setPending(undefined)}
          onConfirm={() => save(pending)}
        />
      ) : (
        <>
          <View style={styles.chips}>
            {coaches.map((coach) => (
              <Chip
                key={coach.id}
                role="radio"
                label={personName(coach)}
                leading={<Avatar owner={coach} size={32} />}
                selected={coach.id === currentId}
                disabled={assign.isPending}
                onPress={() => choose(coach)}
              />
            ))}
            {currentId && (
              <Chip label="Aucun coach" selected={false} disabled={assign.isPending} onPress={() => choose(null)} />
            )}
            {assign.isPending && <ActivityIndicator color={Palette.inkSecondary} />}
          </View>
          {assign.error && <Notice tone="danger">{assign.error.message}</Notice>}
        </>
      )}
    </Inset>
  );
}

const styles = StyleSheet.create({
  start: { alignSelf: "flex-start" },
  heading: { flexDirection: "row", alignItems: "center", gap: 8 },
  flex: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
});
