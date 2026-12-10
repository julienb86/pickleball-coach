import { Tabs } from "expo-router/js-tabs";

import { RoleGuard } from "@/components/role-guard";
import { tabIcon, tabScreenOptions } from "@/components/tab-options";
import { useAccounts, useIsAdmin } from "@/lib/queries/accounts";

export default function CoachLayout() {
  const { data: isAdmin } = useIsAdmin();
  const { data: accounts } = useAccounts(isAdmin === true);
  const pendingCount = accounts?.filter((a) => !a.approved).length ?? 0;

  return (
    <RoleGuard role="coach">
      <Tabs screenOptions={tabScreenOptions("/(coach)/profile")}>
        <Tabs.Screen name="dashboard" options={{ title: "Tableau de bord", tabBarIcon: tabIcon("dashboard") }} />
        <Tabs.Screen name="calendar" options={{ title: "Calendrier", tabBarIcon: tabIcon("calendar") }} />
        <Tabs.Screen name="exercises" options={{ title: "Exercices", tabBarIcon: tabIcon("exercises") }} />
        <Tabs.Screen name="evaluations" options={{ title: "Évaluations", tabBarIcon: tabIcon("video") }} />
        <Tabs.Screen
          name="accounts"
          options={{
            title: "Comptes",
            href: isAdmin ? undefined : null,
            tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
            tabBarIcon: tabIcon("accounts"),
          }}
        />
        <Tabs.Screen name="coaches" options={{ title: "Coachs", tabBarIcon: tabIcon("coach") }} />
        <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: tabIcon("profile") }} />
      </Tabs>
    </RoleGuard>
  );
}
