import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Inset } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { TextField } from "@/components/ui/text-field";
import { useSetTemporaryPassword } from "@/lib/queries/accounts";
import { getPasswordRules, isStrongPassword } from "@/lib/validation";

const LOWER = "abcdefghijkmnopqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const SPECIAL = "!@#$%&*?";

/** Fixed-width font, so each character of the password is easy to read out. */
const MONO = Platform.select({ ios: "Menlo", default: "monospace" });

/** 12 characters meeting every rule, without look-alikes (l/1, O/0) since it is read out or copied by hand. */
function generatePassword(): string {
  const random = (max: number) => {
    const buffer = new Uint32Array(1);
    // Real randomness when the platform provides it.
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(buffer);
    else buffer[0] = Math.floor(Math.random() * 2 ** 32);
    return buffer[0] % max;
  };
  const pick = (set: string) => set[random(set.length)];
  const all = LOWER + UPPER + DIGITS + SPECIAL;
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SPECIAL)];
  while (chars.length < 12) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** Admin only: give an account a temporary password to pass on to the person. */
export function TemporaryPasswordPanel({ userId, onClose }: { userId: string; onClose: () => void }) {
  const setPassword = useSetTemporaryPassword();
  const [password, setPasswordText] = useState(generatePassword);
  const strong = isStrongPassword(password);

  if (setPassword.isSuccess) {
    return (
      <Inset>
        <Notice tone="success">Mot de passe provisoire enregistré :</Notice>
        <AppText variant="section" style={styles.password} selectable>
          {setPassword.variables.password}
        </AppText>
        <AppText variant="secondary" tone="secondary">
          Transmettez-le à la personne : elle se connecte avec, puis le change dans l’onglet Profil.
        </AppText>
        <View style={styles.actions}>
          <Button label="Fermer" variant="quiet" size="compact" onPress={onClose} />
        </View>
      </Inset>
    );
  }

  return (
    <Inset>
      <TextField
        label="Mot de passe provisoire"
        value={password}
        onChangeText={setPasswordText}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        style={styles.input}
      />
      <Button
        label="Générer un autre"
        variant="quiet"
        size="compact"
        icon="regenerate"
        onPress={() => setPasswordText(generatePassword())}
        style={styles.start}
      />
      {!strong &&
        getPasswordRules(password)
          .filter((rule) => !rule.met)
          .map((rule) => (
            <AppText key={rule.label} variant="caption" tone="secondary">
              Il manque : {rule.label.charAt(0).toLowerCase() + rule.label.slice(1)}
            </AppText>
          ))}
      {setPassword.isError && <Notice tone="danger">{setPassword.error.message}</Notice>}
      <View style={styles.actions}>
        <Button label="Annuler" variant="quiet" size="compact" onPress={onClose} disabled={setPassword.isPending} />
        <Button
          label="Enregistrer"
          size="compact"
          disabled={!strong}
          loading={setPassword.isPending}
          onPress={() => setPassword.mutate({ userId, password })}
        />
      </View>
    </Inset>
  );
}

const styles = StyleSheet.create({
  input: { fontFamily: MONO, fontSize: 20, letterSpacing: 1, textAlign: "center" },
  password: { fontFamily: MONO, letterSpacing: 1, textAlign: "center" },
  start: { alignSelf: "flex-start" },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
});
