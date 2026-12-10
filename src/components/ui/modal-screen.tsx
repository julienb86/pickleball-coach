import type { ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { AppText } from "@/components/ui/app-text";
import { Button } from "@/components/ui/button";
import { MaxContentWidth, Palette } from "@/constants/theme";

/**
 * A full-screen step over the tabs (picking exercises, choosing a date): a
 * title, a way back, the content, and the action that ends the step.
 */
export function ModalScreen({
  title,
  closeLabel = "Fermer",
  onClose,
  closeDisabled = false,
  footer,
  children,
}: {
  title: string;
  closeLabel?: string;
  onClose: () => void;
  closeDisabled?: boolean;
  /** Stays in view under the list: the button that completes the step. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      {/* A Modal is outside the app's safe area provider on some platforms. */}
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <View style={styles.header}>
            <AppText variant="section" numberOfLines={2} style={styles.title} accessibilityRole="header">
              {title}
            </AppText>
            <Button label={closeLabel} variant="quiet" size="compact" onPress={onClose} disabled={closeDisabled} />
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
          {footer && <View style={styles.footer}>{footer}</View>}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.line,
  },
  title: { flex: 1 },
  scroll: { backgroundColor: Palette.canvas },
  content: { width: "100%", maxWidth: MaxContentWidth, alignSelf: "center", padding: 16, paddingBottom: 32, gap: 16 },
  footer: {
    padding: 16,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.line,
    backgroundColor: Palette.surface,
  },
});
