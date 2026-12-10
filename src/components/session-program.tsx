import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { ExerciseForm } from "@/components/exercise-form";
import { ExercisePicker } from "@/components/exercise-picker";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Inset } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { Notice } from "@/components/ui/notice";
import { Palette } from "@/constants/theme";
import { principleLevelLabel } from "@/lib/exercise-library";
import {
  useAddToProgram,
  useMoveProgramItem,
  useProgram,
  useRemoveProgramItem,
  useUpdateProgramItem,
  type ProgramItem,
} from "@/lib/queries/program";

/** The exercises of a session, built and edited by the session's coach. */
export function SessionProgram({ sessionId, dateLabel }: { sessionId: string; dateLabel: string }) {
  const program = useProgram(sessionId);
  const add = useAddToProgram(sessionId);
  const move = useMoveProgramItem(sessionId);
  const [picking, setPicking] = useState(false);

  const items = program.data ?? [];
  const alreadyInProgram = new Set(items.flatMap((item) => (item.exercise_id ? [item.exercise_id] : [])));

  return (
    <View style={styles.section}>
      <AppText variant="bodyStrong">
        Programme{items.length > 0 ? ` : ${items.length} exercice${items.length > 1 ? "s" : ""}` : ""}
      </AppText>

      {program.isPending && <ActivityIndicator color={Palette.inkSecondary} />}
      {program.isError && <Notice tone="danger">{program.error.message}</Notice>}
      {program.isSuccess && items.length === 0 && (
        <AppText variant="secondary" tone="secondary">
          Aucun exercice dans cette séance.
        </AppText>
      )}

      {/* The program is run in this order: the numbers are the sequence. */}
      {items.map((item, index) => (
        <ProgramRow
          key={item.id}
          sessionId={sessionId}
          item={item}
          index={index}
          isLast={index === items.length - 1}
          onMove={(delta) => move.mutate({ index, delta })}
          moving={move.isPending}
        />
      ))}
      {move.isError && <Notice tone="danger">{move.error.message}</Notice>}

      <Button label="Ajouter des exercices" variant="secondary" icon="add" onPress={() => setPicking(true)} />

      {/* Mounted only while open, so each opening starts with nothing ticked. */}
      {picking && (
        <ExercisePicker
          title={`Séance du ${dateLabel}`}
          alreadyInProgram={alreadyInProgram}
          pending={add.isPending}
          error={add.error}
          onClose={() => {
            add.reset();
            setPicking(false);
          }}
          onConfirm={(exercises) => add.mutate(exercises, { onSuccess: () => setPicking(false) })}
        />
      )}
    </View>
  );
}

/** The exercises of a session, as shown to the coaches who did not lead it. */
export function ProgramReadOnly({ sessionId }: { sessionId: string }) {
  const program = useProgram(sessionId);
  const items = program.data ?? [];

  return (
    <View style={styles.section}>
      <AppText variant="bodyStrong">Exercices réalisés{items.length > 0 ? ` : ${items.length}` : ""}</AppText>

      {program.isPending && <ActivityIndicator color={Palette.inkSecondary} />}
      {program.isError && <Notice tone="danger">{program.error.message}</Notice>}
      {program.isSuccess && items.length === 0 && (
        <AppText variant="secondary" tone="secondary">
          Aucun exercice enregistré pour cette séance.
        </AppText>
      )}

      {items.map((item, index) => (
        <View key={item.id} style={styles.item}>
          <ItemText item={item} index={index} />
        </View>
      ))}
    </View>
  );
}

function ItemText({ item, index }: { item: ProgramItem; index: number }) {
  const label = principleLevelLabel(item.category, item.difficulty);
  return (
    <View style={styles.itemRow}>
      <AppText variant="bodyStrong" tone="secondary" numeric style={styles.number}>
        {index + 1}
      </AppText>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{item.title}</AppText>
        {!!label && (
          <AppText variant="caption" tone="secondary">
            {label}
          </AppText>
        )}
        {!!item.description && (
          <AppText variant="secondary" style={styles.description}>
            {item.description}
          </AppText>
        )}
      </View>
    </View>
  );
}

function ProgramRow({
  sessionId,
  item,
  index,
  isLast,
  onMove,
  moving,
}: {
  sessionId: string;
  item: ProgramItem;
  index: number;
  isLast: boolean;
  onMove: (delta: -1 | 1) => void;
  moving: boolean;
}) {
  const update = useUpdateProgramItem(sessionId);
  const remove = useRemoveProgramItem(sessionId);
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <Inset>
        <ExerciseForm
          initial={{ title: item.title, description: item.description ?? "" }}
          submitLabel="Enregistrer"
          note="Modifie seulement cette séance. La bibliothèque ne change pas."
          pending={update.isPending}
          error={update.error}
          onCancel={() => setEditing(false)}
          onSubmit={(text) => update.mutate({ id: item.id, ...text }, { onSuccess: () => setEditing(false) })}
        />
      </Inset>
    );
  }

  return (
    <View style={styles.item}>
      <ItemText item={item} index={index} />
      {remove.isError && <Notice tone="danger">{remove.error.message}</Notice>}
      <View style={styles.actions}>
        <IconButton icon="moveUp" label={`Monter ${item.title}`} disabled={index === 0 || moving} onPress={() => onMove(-1)} />
        <IconButton icon="moveDown" label={`Descendre ${item.title}`} disabled={isLast || moving} onPress={() => onMove(1)} />
        <View style={styles.flex} />
        <Button label="Modifier" variant="quiet" size="compact" icon="edit" onPress={() => setEditing(true)} />
        <Button
          label="Retirer"
          variant="quietDanger"
          size="compact"
          loading={remove.isPending}
          onPress={() => remove.mutate(item.id)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10, paddingTop: 4 },
  item: {
    gap: 4,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.line,
  },
  itemRow: { flexDirection: "row", gap: 10 },
  number: { width: 20 },
  flex: { flex: 1 },
  description: { marginTop: 4 },
  actions: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4, marginLeft: 22 },
});
