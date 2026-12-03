import { AppState, Platform } from "react-native";
import { Stack } from "expo-router";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { headerStyle, headerTintColor } from "@/components/header-avatar";
import { AuthProvider } from "@/hooks/use-auth";

// A native stack header takes a background color only.
const stackHeader = {
  headerShown: true,
  headerBackTitle: "Retour",
  headerStyle: { backgroundColor: headerStyle.backgroundColor },
  headerTintColor,
};

const queryClient = new QueryClient();

// On a phone, refresh the data when the app comes back to the foreground, as
// the web does on tab focus: a validated account gets in, and the pending
// badge is current when the administrator opens the app after the email.
if (Platform.OS !== "web") {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener("change", (state) => setFocused(state === "active"));
    return () => subscription.remove();
  });
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false }}>
          {/* Opened over the tabs, with a back button (coach and player). */}
          <Stack.Screen
            name="evaluation/new"
            options={{ ...stackHeader, title: "Nouvelle évaluation" }}
          />
          <Stack.Screen
            name="evaluation/[id]"
            options={{ ...stackHeader, title: "Évaluation" }}
          />
        </Stack>
      </AuthProvider>
    </QueryClientProvider>
  );
}
