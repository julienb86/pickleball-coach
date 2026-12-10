import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Icon } from "@/components/ui/icon";
import { Palette } from "@/constants/theme";

const TONES = {
  success: { icon: "success", color: Palette.success },
  warning: { icon: "warning", color: Palette.warning },
  danger: { icon: "error", color: Palette.danger },
} as const;

/**
 * A short message after an action: what happened, or what went wrong and
 * what to do. The color is on the icon; the text stays dark enough to read.
 */
export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  const { icon, color } = TONES[tone];
  return (
    <View style={styles.row} accessibilityRole={tone === "danger" ? "alert" : undefined}>
      <Icon name={icon} size={18} color={color} style={styles.icon} />
      <AppText variant="secondary" style={styles.text}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  icon: { marginTop: 1 },
  text: { flex: 1 },
});
