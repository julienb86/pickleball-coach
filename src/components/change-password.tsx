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
  const [saved, setSaved] = useState<"done" | "others-still-signed-in" | null>(null);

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
    if (updateError) {
      setBusy(false);
      setError(authErrorMessage(updateError));
      return;
    }
    // Whoever knew the old password may still be signed in elsewhere:
    // changing it must shut them out too. This device stays signed in.
    const { error: revokeError } = await supabase.auth.signOut({ scope: "others" });
    setBusy(false);
    reset();
    setOpen(false);
    setSaved(revokeError ? "others-still-signed-in" : "done");
  }

  if (!open) {
    return (
      <View style={styles.closed}>
        {saved === "done" && (
          <Notice tone="success">Mot de passe modifié. Vos autres appareils ont été déconnectés.</Notice>
        )}
        {saved === "others-still-signed-in" && (
          <Notice tone="warning">
            Mot de passe modifié, mais vos autres appareils n’ont pas pu être déconnectés. Déconnectez-les depuis
            chacun d’eux, ou changez à nouveau votre mot de passe plus tard.
          </Notice>
        )}
        <Button
          label="Changer mon mot de passe"
          variant="secondary"
          icon="password"
          onPress={() => {
            setSaved(null);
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
