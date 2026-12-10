import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { isNewPasswordReady, NewPasswordFields } from "@/components/new-password-fields";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { supabase } from "@/lib/supabase";
import { authErrorMessage } from "@/lib/validation";

/** In the Profile tab: set a new password while signed in. */
export function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function reset() {
    setPassword("");
    setConfirm("");
    setSubmitted(false);
    setError(null);
  }

  async function save() {
    setSubmitted(true);
    if (!isNewPasswordReady(password, confirm)) return;
    setError(null);
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(authErrorMessage(updateError));
      return;
    }
    reset();
    setOpen(false);
    setSaved(true);
  }

  if (!open) {
    return (
      <View style={styles.closed}>
        {saved && <Notice tone="success">Mot de passe modifié.</Notice>}
        <Button
          label="Changer mon mot de passe"
          variant="secondary"
          icon="password"
          onPress={() => {
            setSaved(false);
            setOpen(true);
          }}
        />
      </View>
    );
  }

  return (
    <Card>
      <NewPasswordFields
        password={password}
        confirm={confirm}
        onChangePassword={setPassword}
        onChangeConfirm={setConfirm}
        showMismatch={submitted}
      />
      {error && <Notice tone="danger">{error}</Notice>}
      <View style={styles.actions}>
        <Button
          label="Annuler"
          variant="quiet"
          size="compact"
          disabled={busy}
          onPress={() => {
            reset();
            setOpen(false);
          }}
        />
        <Button label="Enregistrer le mot de passe" size="compact" loading={busy} onPress={save} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  closed: { gap: 10 },
  actions: { flexDirection: "row", justifyContent: "flex-end", flexWrap: "wrap", gap: 8 },
});
