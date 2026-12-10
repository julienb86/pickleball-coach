import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Icon, type IconName } from "@/components/ui/icon";
import { Palette, Radius } from "@/constants/theme";

/** An empty list says what will appear here and how to get it. */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description?: string;
  /** Usually a Button that fills the list. */
  action?: ReactNode;
}) {
  return (
    <View style={styles.box}>
      <Icon name={icon} size={28} />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        {description && (
          <AppText variant="secondary" tone="secondary">
            {description}
          </AppText>
        )}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: Palette.surface, borderRadius: Radius.group, padding: 20, gap: 12 },
  text: { gap: 4 },
});
