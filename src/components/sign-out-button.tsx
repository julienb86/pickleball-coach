import { useState } from "react";
import { Alert, Pressable } from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { Icon } from "@/components/ui/icon";
import { Club } from "@/constants/club";
import { IS_TEST_DATABASE, supabase } from "@/lib/supabase";

// White on the orange header of the test database.
const signOutColor = IS_TEST_DATABASE ? "#fff" : Club.red;

export function SignOutButton() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function handleSignOut() {
    setBusy(true);
    // Local scope: the user's other devices stay signed in.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    setBusy(false);
    if (error) {
      Alert.alert("Déconnexion impossible", error.message);
      return;
    }
    // The next account on this device must not see this account's cached data.
    queryClient.clear();
  }

  return (
    <Pressable
      onPress={handleSignOut}
      disabled={busy}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Se déconnecter"
      accessibilityState={{ disabled: busy }}
      style={{ opacity: busy ? 0.5 : 1 }}>
      <Icon name="signOut" size={24} color={signOutColor} />
    </Pressable>
  );
}
