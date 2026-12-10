import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Icon } from "@/components/ui/icon";
import { TextField } from "@/components/ui/text-field";
import { Palette } from "@/constants/theme";
import { getPasswordRules, isStrongPassword } from "@/lib/validation";

/** True when both fields hold the same strong password. */
export function isNewPasswordReady(password: string, confirm: string): boolean {
  return isStrongPassword(password) && password === confirm;
}

/** New password + confirmation, with the live checklist of the password rules. */
export function NewPasswordFields({
  password,
  confirm,
  onChangePassword,
  onChangeConfirm,
  showMismatch,
}: {
  password: string;
  confirm: string;
  onChangePassword: (value: string) => void;
  onChangeConfirm: (value: string) => void;
  /** Show the "do not match" error (once the user has left the field or submitted). */
  showMismatch: boolean;
}) {
  const mismatch = showMismatch && confirm.length > 0 && password !== confirm;

  return (
    <View style={styles.container}>
      <TextField
        label="Nouveau mot de passe"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        value={password}
        onChangeText={onChangePassword}
      />
      <View style={styles.rules}>
        {getPasswordRules(password).map((rule) => (
          <View
            key={rule.label}
            style={styles.rule}
            accessible
            accessibilityLabel={`${rule.label} : ${rule.met ? "fait" : "à faire"}`}>
            {rule.met ? (
              <Icon name="check" size={16} color={Palette.success} />
            ) : (
              <View style={styles.todo} />
            )}
            <AppText variant="caption" tone={rule.met ? "default" : "secondary"}>
              {rule.label}
            </AppText>
          </View>
        ))}
      </View>
      <TextField
        label="Confirmer le mot de passe"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        value={confirm}
        onChangeText={onChangeConfirm}
        error={mismatch ? "Les mots de passe ne correspondent pas." : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  rules: { gap: 4 },
  rule: { flexDirection: "row", alignItems: "center", gap: 8 },
  // An empty circle the size of the check: the rule still to meet.
  todo: { width: 16, height: 16, alignItems: "center", justifyContent: "center", borderRadius: 8, borderWidth: 1.5, borderColor: Palette.inkTertiary },
});
