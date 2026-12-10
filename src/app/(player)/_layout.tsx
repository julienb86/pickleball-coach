import { Tabs } from "expo-router/js-tabs";

import { RoleGuard } from "@/components/role-guard";
import { tabIcon, tabScreenOptions } from "@/components/tab-options";

export default function PlayerLayout() {
  return (
    <RoleGuard role="player">
      <Tabs screenOptions={tabScreenOptions("/(player)/profile")}>
        <Tabs.Screen name="progress" options={{ title: "Mon progrès", tabBarIcon: tabIcon("progress") }} />
        <Tabs.Screen name="sessions" options={{ title: "Calendrier", tabBarIcon: tabIcon("calendar") }} />
        <Tabs.Screen name="coaches" options={{ title: "Coachs", tabBarIcon: tabIcon("coach") }} />
        <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: tabIcon("profile") }} />
      </Tabs>
    </RoleGuard>
  );
}
