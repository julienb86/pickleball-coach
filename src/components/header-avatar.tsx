import { router, type Href } from "expo-router";
import { Pressable } from "react-native";

import { Avatar } from "@/components/avatar";
import { ClubLogo } from "@/components/club-logo";
import { TEST_COLOR } from "@/components/test-database-badge";
import { Club } from "@/constants/club";
import { useAuth } from "@/hooks/use-auth";
import { IS_TEST_DATABASE } from "@/lib/supabase";

/** Orange header on the test database, white with the club's red line otherwise. */
export const headerStyle = IS_TEST_DATABASE
  ? { backgroundColor: TEST_COLOR }
  : { backgroundColor: "#fff", borderBottomWidth: 3, borderBottomColor: Club.red };
export const headerTintColor = IS_TEST_DATABASE ? "#fff" : Club.black;

/** The header title: the club logo alone, centered between the avatar and sign-out. */
export function HeaderLogo() {
  return <ClubLogo height={32} />;
}

/** The signed-in user's avatar in the header of every screen; opens their profile. */
export function HeaderAvatar({ profileHref }: { profileHref: Href }) {
  const { profile } = useAuth();
  if (!profile) return null;

  return (
    <Pressable
      onPress={() => router.navigate(profileHref)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Mon profil">
      <Avatar owner={profile} size={34} />
    </Pressable>
  );
}
