import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { ChangePassword } from "@/components/change-password";
import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Card, Section } from "@/components/ui/card";
import { Confirm } from "@/components/ui/confirm";
import { Notice } from "@/components/ui/notice";
import { Screen } from "@/components/ui/screen";
import { Palette } from "@/constants/theme";
import { useAuth } from "@/hooks/use-auth";
import { AVATAR_EMOJIS } from "@/lib/avatar";
import { useIsAdmin } from "@/lib/queries/accounts";
import { useDeleteMyAccount, useSetAvatar } from "@/lib/queries/profile";
import { personName } from "@/lib/queries/sessions";

/** Shared by the coach and player tabs: choose a photo or an emoji avatar. */
export function ProfileScreen() {
  const { profile } = useAuth();
  const setAvatar = useSetAvatar();
  const { data: isAdmin } = useIsAdmin();

  if (!profile) return null;

  async function pickPhoto() {
    // The system photo picker needs no permission request.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (!result.canceled) setAvatar.mutate({ kind: "photo", uri: result.assets[0].uri });
  }

  const hasAvatar = !!profile.avatar_photo_at || !!profile.avatar_emoji;

  return (
    <Screen>
      <View style={styles.identity}>
        <View>
          <Avatar owner={profile} size={96} />
          {setAvatar.isPending && (
            <View style={styles.overlay}>
              <ActivityIndicator color={Palette.onAccent} />
            </View>
          )}
        </View>
        <AppText variant="title" style={styles.centered}>
          {personName(profile)}
        </AppText>
        <AppText variant="secondary" tone="secondary">
          {profile.role === "coach" ? "Coach" : "Joueur"}
        </AppText>
      </View>

      <Section title="Avatar">
        <Card>
          {setAvatar.isError && <Notice tone="danger">{setAvatar.error.message}</Notice>}
          <View style={styles.buttons}>
            <Button
              label={profile.avatar_photo_at ? "Changer de photo" : "Choisir une photo"}
              variant="secondary"
              icon="photo"
              onPress={pickPhoto}
              disabled={setAvatar.isPending}
              style={styles.flex}
            />
            {hasAvatar && (
              <Button
                label="Retirer"
                variant="quiet"
                accessibilityLabel="Retirer l’avatar"
                onPress={() => setAvatar.mutate({ kind: "none" })}
                disabled={setAvatar.isPending}
              />
            )}
          </View>
          <AppText variant="secondary" tone="secondary">
            Ou choisissez un emoji :
          </AppText>
          <View style={styles.grid}>
            {AVATAR_EMOJIS.map((emoji) => {
              const selected = !profile.avatar_photo_at && profile.avatar_emoji === emoji;
              return (
                <Pressable
                  key={emoji}
                  style={({ pressed }) => [styles.emoji, pressed && styles.emojiPressed, selected && styles.emojiSelected]}
                  onPress={() => setAvatar.mutate({ kind: "emoji", emoji })}
                  disabled={setAvatar.isPending}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}>
                  {/* The avatars are emojis by choice: they stay. */}
                  <Text style={styles.emojiText}>{emoji}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      </Section>

      <Section title="Sécurité">
        <ChangePassword />
      </Section>

      {/* The database refuses it too: the app must keep its administrator. */}
      {isAdmin === false && <DeleteMyAccount isCoach={profile.role === "coach"} />}
    </Screen>
  );
}

// Two steps rather than Alert.alert, which does nothing on the web.
function DeleteMyAccount({ isCoach }: { isCoach: boolean }) {
  const remove = useDeleteMyAccount();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        label="Supprimer mon compte"
        variant="quietDanger"
        icon="delete"
        onPress={() => setConfirming(true)}
        style={styles.deleteLink}
      />
    );
  }

  return (
    <Card>
      <AppText variant="bodyStrong" tone="danger">
        Supprimer définitivement votre compte ?
      </AppText>
      <Confirm
        message={`Votre compte, votre photo et vos données (présences, notes, objectifs) seront effacés. Cette action est irréversible.${
          isCoach ? " Vos séances restent dans le calendrier, sans coach, et vos exercices restent dans la bibliothèque." : ""
        }`}
        confirmLabel="Supprimer définitivement"
        pending={remove.isPending}
        error={remove.error}
        onCancel={() => setConfirming(false)}
        onConfirm={() => remove.mutate()}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: "center", gap: 4, paddingTop: 8 },
  centered: { textAlign: "center", marginTop: 8 },
  overlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 48,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  buttons: { flexDirection: "row", gap: 8, alignItems: "center" },
  flex: { flex: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  emoji: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: Palette.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  emojiPressed: { backgroundColor: Palette.fill },
  emojiSelected: { borderColor: Palette.accent, backgroundColor: Palette.accentSoft },
  emojiText: { fontSize: 26 },
  deleteLink: { alignSelf: "center", marginTop: 8 },
});
