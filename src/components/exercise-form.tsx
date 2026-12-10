import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextField } from "@/components/ui/text-field";
import type { ExerciseText } from "@/lib/queries/exercises";

/** Title and instructions of an exercise, in the library or in a session. */
export function ExerciseForm({
  initial,
  note,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  initial?: ExerciseText;
  /** Reminds what saving changes: the library for everyone, or one session. */
  note?: string;
  submitLabel: string;
  pending: boolean;
  error: Error | null;
  onSubmit: (text: ExerciseText) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");

  return (
    <View style={styles.form}>
      <TextField label="Titre" value={title} onChangeText={setTitle} />
      <TextField label="Consigne" value={description} onChangeText={setDescription} multiline />
      {note && (
        <AppText variant="caption" tone="secondary">
          {note}
        </AppText>
      )}
      {error && <Notice tone="danger">{error.message}</Notice>}
      <View style={styles.actions}>
        <Button label="Annuler" variant="quiet" size="compact" onPress={onCancel} disabled={pending} />
        <Button
          label={submitLabel}
          size="compact"
          disabled={title.trim().length === 0}
          loading={pending}
          onPress={() => onSubmit({ title: title.trim(), description: description.trim() })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
});
