import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Icon, type IconName } from "@/components/ui/icon";
import { MinTouchSize, Palette, Radius } from "@/constants/theme";

type Variant = "primary" | "secondary" | "quiet" | "danger" | "quietDanger";

const LOOK = {
  primary: { background: Palette.accent, pressed: Palette.accentPressed, content: Palette.onAccent, tone: "onAccent" },
  secondary: { background: Palette.surface, pressed: Palette.fill, content: Palette.ink, tone: "default" },
  quiet: { background: "transparent", pressed: Palette.fill, content: Palette.accent, tone: "accent" },
  /** Confirms what cannot be undone. */
  danger: { background: Palette.danger, pressed: Palette.accentPressed, content: Palette.onAccent, tone: "onAccent" },
  /** Opens a destructive action, which then asks to confirm. */
  quietDanger: { background: "transparent", pressed: Palette.fill, content: Palette.danger, tone: "danger" },
} as const;

/** The label names the action: « Publier l'évaluation », not « Valider ». */
export function Button({
  label,
  onPress,
  variant = "primary",
  size = "regular",
  icon,
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  /** Compact: inside a row or next to another button. */
  size?: "regular" | "compact";
  icon?: IconName;
  disabled?: boolean;
  /** Shows a spinner and blocks a second press while the action runs. */
  loading?: boolean;
  /** When the label alone is unclear out of context (several rows, same button). */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const look = LOOK[variant];
  const inactive = disabled || loading;
  const compact = size === "compact";

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      hitSlop={compact ? 4 : 0}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        variant === "secondary" && styles.outlined,
        { backgroundColor: pressed ? look.pressed : look.background },
        inactive && styles.inactive,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={look.content} />
      ) : (
        icon && <Icon name={icon} size={compact ? 18 : 20} color={look.content} />
      )}
      <AppText variant={compact ? "secondary" : "bodyStrong"} tone={look.tone} style={compact && styles.compactLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MinTouchSize,
    borderRadius: Radius.control,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  compact: { minHeight: 40, paddingHorizontal: 12, gap: 6 },
  compactLabel: { fontWeight: "600" },
  outlined: { borderWidth: 1, borderColor: Palette.line },
  inactive: { opacity: 0.5 },
});
