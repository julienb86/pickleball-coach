import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Palette, Radius } from "@/constants/theme";

/** A titled part of a screen. The title sits on the canvas, above its content. */
export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <AppText variant="section" accessibilityRole="header">
          {title}
        </AppText>
        {description && (
          <AppText variant="secondary" tone="secondary">
            {description}
          </AppText>
        )}
      </View>
      {children}
    </View>
  );
}

/** One thing that forms a whole (a form, a session): a white surface on the canvas. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** A box inside a card, for a step that opens in place (choosing a coach, a password). */
export function Inset({ children }: { children: ReactNode }) {
  return <View style={styles.inset}>{children}</View>;
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  heading: { gap: 4 },
  card: { backgroundColor: Palette.surface, borderRadius: Radius.group, padding: 16, gap: 12 },
  inset: { backgroundColor: Palette.canvas, borderRadius: Radius.control, padding: 12, gap: 10 },
});
