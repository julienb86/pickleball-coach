import { useState } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { TemporaryPasswordPanel } from "@/components/temporary-password-panel";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Card, Section } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { Notice } from "@/components/ui/notice";
import { Screen, ScreenLoading } from "@/components/ui/screen";
import { TextField } from "@/components/ui/text-field";
import { Palette, Radius } from "@/constants/theme";
import { useAuth } from "@/hooks/use-auth";
import {
  type Account,
  useAccounts,
  useApproveAccount,
  useDeleteAccount,
  useDemoteToPlayer,
  useIsAdmin,
  usePromoteToCoach,
} from "@/lib/queries/accounts";
import { personName } from "@/lib/queries/sessions";

export default function AccountsScreen() {
  const myId = useAuth().session?.user.id;
  const { data: isAdmin, isLoading } = useIsAdmin();
  const accounts = useAccounts(isAdmin === true);
  const promote = usePromoteToCoach();
  const [email, setEmail] = useState("");

  if (isLoading) return <ScreenLoading />;

  // The tab is hidden for everyone else, and the database refuses them anyway.
  if (!isAdmin) {
    return <Redirect href="/(coach)/dashboard" />;
  }

  const all = accounts.data ?? [];
  const pending = all.filter((a) => !a.approved);
  const approved = all.filter((a) => a.approved);
  const canSubmit = email.trim().length > 0;

  function handleSubmit() {
    promote.mutate(email.trim(), { onSuccess: () => setEmail("") });
  }

  return (
    <Screen title="Comptes" refreshing={accounts.isRefetching} onRefresh={accounts.refetch}>
      {pending.length > 0 && <AccountSection title="À valider" accounts={pending} myId={myId} />}

      <Section
        title="Ajouter un coach"
        description="La personne crée d’abord son compte dans l’application, puis vous saisissez son email ici.">
        <Card>
          <TextField
            label="Email du futur coach"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="off"
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={() => canSubmit && !promote.isPending && handleSubmit()}
          />
          {promote.isError && <Notice tone="danger">{promote.error.message}</Notice>}
          {promote.isSuccess && (
            <Notice tone="success">
              {personName(promote.data)} est maintenant coach. Le changement s’applique à son prochain lancement de
              l’application.
            </Notice>
          )}
          <Button
            label="Passer coach"
            icon="addPerson"
            disabled={!canSubmit}
            loading={promote.isPending}
            onPress={handleSubmit}
          />
        </Card>
      </Section>

      {accounts.isLoading && <ActivityIndicator color={Palette.inkSecondary} />}
      {accounts.isError && <Notice tone="danger">{accounts.error.message}</Notice>}
      {accounts.isSuccess && (
        <>
          <AccountSection title="Coachs" accounts={approved.filter((a) => a.role === "coach")} myId={myId} />
          <AccountSection title="Joueurs" accounts={approved.filter((a) => a.role === "player")} myId={myId} />
        </>
      )}
    </Screen>
  );
}

function AccountSection({
  title,
  accounts,
  myId,
}: {
  title: string;
  accounts: Account[];
  myId: string | undefined;
}) {
  return (
    <Section title={`${title} (${accounts.length})`}>
      {accounts.length === 0 ? (
        <AppText variant="secondary" tone="secondary">
          Aucun compte.
        </AppText>
      ) : (
        <View style={styles.group}>
          {accounts.map((account, index) => (
            <AccountRow key={account.id} account={account} isMe={account.id === myId} divided={index > 0} />
          ))}
        </View>
      )}
    </Section>
  );
}

// Stacked (name, then actions, then panel) so nothing gets squeezed on a phone screen.
function AccountRow({ account, isMe, divided }: { account: Account; isMe: boolean; divided: boolean }) {
  const remove = useDeleteAccount();
  const approve = useApproveAccount();
  const demote = useDemoteToPlayer();
  const [confirming, setConfirming] = useState<"delete" | "demote" | null>(null);
  const [settingPassword, setSettingPassword] = useState(false);
  const busy = remove.isPending || approve.isPending || demote.isPending;
  const name = personName(account);

  return (
    <View style={[styles.row, divided && styles.divided]}>
      <View style={styles.identity}>
        <Avatar owner={account} size={40} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">
            {name}
            {isMe && " (vous)"}
          </AppText>
          <AppText variant="secondary" tone="secondary">
            {account.email}
          </AppText>
        </View>
      </View>

      {approve.isError && <Notice tone="danger">{approve.error.message}</Notice>}

      {!isMe && confirming === "delete" && (
        <Confirm
          message="Supprimer définitivement ce compte et toutes ses données (présences, notes, objectifs) ?"
          confirmLabel={account.approved ? "Supprimer le compte" : "Refuser le compte"}
          pending={remove.isPending}
          error={remove.error}
          onCancel={() => setConfirming(null)}
          onConfirm={() => remove.mutate(account.id, { onSuccess: () => setConfirming(null) })}
        />
      )}

      {!isMe && confirming === "demote" && (
        <Confirm
          message="Repasser ce coach en joueur ? Ses séances à venir seront libérées pour les autres coachs. Ses séances passées et ses exercices sont conservés."
          confirmLabel="Repasser joueur"
          destructive={false}
          pending={demote.isPending}
          error={demote.error}
          onCancel={() => setConfirming(null)}
          onConfirm={() => demote.mutate(account.id, { onSuccess: () => setConfirming(null) })}
        />
      )}

      {!isMe && !confirming && (
        <View style={styles.actions}>
          {!account.approved && (
            <Button
              label="Valider"
              size="compact"
              icon="check"
              accessibilityLabel={`Valider le compte de ${name}`}
              loading={approve.isPending}
              disabled={busy}
              onPress={() => approve.mutate(account.id)}
            />
          )}
          {account.approved && !settingPassword && (
            <Button
              label="Mot de passe"
              variant="quiet"
              size="compact"
              icon="password"
              accessibilityLabel={`Mot de passe provisoire pour ${name}`}
              disabled={busy}
              onPress={() => setSettingPassword(true)}
            />
          )}
          {account.role === "coach" && account.approved && (
            <Button
              label="Repasser joueur"
              variant="quiet"
              size="compact"
              disabled={busy}
              onPress={() => setConfirming("demote")}
            />
          )}
          <Button
            label={account.approved ? "Supprimer" : "Refuser"}
            variant="quietDanger"
            size="compact"
            accessibilityLabel={`${account.approved ? "Supprimer" : "Refuser"} le compte de ${name}`}
            disabled={busy}
            onPress={() => setConfirming("delete")}
          />
        </View>
      )}

      {/* At full width, so the password has room to be read. */}
      {settingPassword && (
        <TemporaryPasswordPanel userId={account.id} onClose={() => setSettingPassword(false)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: Palette.surface, borderRadius: Radius.group, overflow: "hidden" },
  row: { padding: 16, gap: 10 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.line },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  flex: { flex: 1 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginLeft: 44 },
});
