import type { ReactNode } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { MaxContentWidth, Palette } from "@/constants/theme";

/**
 * A scrolling screen on the grey canvas, with an optional title and
 * description. On the web the content keeps a readable width.
 */
export function Screen({
  title,
  description,
  refreshing,
  onRefresh,
  children,
}: {
  title?: string;
  description?: string;
  /** Pull to refresh, when both are given. */
  refreshing?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
}) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing ?? false} onRefresh={onRefresh} /> : undefined
      }>
      {(title || description) && (
        <View style={styles.heading}>
          {title && (
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
          )}
          {description && (
            <AppText variant="secondary" tone="secondary">
              {description}
            </AppText>
          )}
        </View>
      )}
      {children}
    </ScrollView>
  );
}

/** While a screen's data loads. */
export function ScreenLoading() {
  return (
    <View style={styles.centered}>
      <ActivityIndicator color={Palette.inkSecondary} />
    </View>
  );
}

/** A screen whose data could not load: what failed, and a way to try again. */
export function ScreenError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.centered}>
      <View style={styles.error}>
        <Notice tone="danger">{message}</Notice>
        <Button label="Réessayer" variant="secondary" icon="regenerate" onPress={onRetry} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: Palette.canvas },
  content: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    padding: 16,
    paddingBottom: 40,
    gap: 20,
  },
  heading: { gap: 6 },
  centered: { flex: 1, backgroundColor: Palette.canvas, alignItems: "center", justifyContent: "center", padding: 24 },
  error: { width: "100%", maxWidth: 420, gap: 16 },
});
