import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/**
 * The second step of a destructive action, shown in place. Alert.alert does
 * nothing on the web, so the app asks with this instead.
 */
export function Confirm({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  pending,
  error,
  destructive = true,
}: {
  message: string;
  /** Names the action: « Supprimer le compte », not « OK ». */
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  pending: boolean;
  error?: Error | null;
  /** False for a change that can be undone (replacing a coach). */
  destructive?: boolean;
}) {
  return (
    <View style={styles.box}>
      <AppText variant="secondary">{message}</AppText>
      {error && <Notice tone="danger">{error.message}</Notice>}
      <View style={styles.actions}>
        <Button label="Annuler" variant="quiet" size="compact" onPress={onCancel} disabled={pending} />
        <Button
          label={confirmLabel}
          variant={destructive ? "danger" : "primary"}
          size="compact"
          onPress={onConfirm}
          loading={pending}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  actions: { flexDirection: "row", justifyContent: "flex-end", flexWrap: "wrap", gap: 8 },
});
