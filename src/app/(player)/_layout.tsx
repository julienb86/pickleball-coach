import { Text } from "react-native";
import { Tabs } from "expo-router/js-tabs";

import { HeaderAvatar, HeaderLogo, headerStyle, headerTintColor } from "@/components/header-avatar";
import { Club } from "@/constants/club";
import { RoleGuard } from "@/components/role-guard";
import { SignOutButton } from "@/components/sign-out-button";

export default function PlayerLayout() {
  return (
    <RoleGuard role="player">
      <Tabs
        screenOptions={{
          headerTitle: () => <HeaderLogo />,
          headerTitleAlign: "center",
          headerStyle,
          headerTintColor,
          tabBarActiveTintColor: Club.red,
          headerLeft: () => <HeaderAvatar profileHref="/(player)/profile" />,
          headerLeftContainerStyle: { paddingLeft: 16 },
          headerRight: () => <SignOutButton />,
          headerRightContainerStyle: { paddingRight: 16 },
        }}>
        <Tabs.Screen
          name="progress"
          options={{ title: "Mon progrès", tabBarIcon: () => <Text style={{ fontSize: 20 }}>📈</Text> }}
        />
        <Tabs.Screen
          name="sessions"
          options={{ title: "Calendrier", tabBarIcon: () => <Text style={{ fontSize: 20 }}>📅</Text> }}
        />
        <Tabs.Screen
          name="coaches"
          options={{ title: "Coachs", tabBarIcon: () => <Text style={{ fontSize: 20 }}>🧑‍🏫</Text> }}
        />
        <Tabs.Screen
          name="profile"
          options={{ title: "Profil", tabBarIcon: () => <Text style={{ fontSize: 20 }}>🙂</Text> }}
        />
      </Tabs>
    </RoleGuard>
  );
}
