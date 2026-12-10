import type { ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Icon } from "@/components/ui/icon";
import { Palette, Radius } from "@/constants/theme";

/**
 * Something to turn on and off: a filter, a player present, a coach chosen.
 * The count, when given, follows the label.
 */
export function Chip({
  label,
  count,
  leading,
  selected,
  onPress,
  disabled = false,
  role = "button",
}: {
  label: string;
  count?: number;
  /** An avatar. A ticked chip with an avatar also shows a check. */
  leading?: ReactNode;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** checkbox for several choices, radio for one. */
  role?: "button" | "checkbox" | "radio";
}) {
  const state = role === "button" ? { selected, disabled } : { checked: selected, disabled };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole={role}
      accessibilityState={state}
      accessibilityLabel={count === undefined ? label : `${label}, ${count}`}
      style={({ pressed }) => [
        styles.chip,
        !!leading && styles.withLeading,
        selected ? styles.selected : pressed && styles.pressed,
      ]}>
      {leading}
      <AppText variant="secondary" style={[styles.label, selected && styles.labelSelected]}>
        {label}
      </AppText>
      {count !== undefined && (
        <AppText variant="secondary" numeric style={selected ? styles.labelSelected : styles.count}>
          {count}
        </AppText>
      )}
      {selected && !!leading && <Icon name="check" size={16} color={Palette.accentPressed} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    backgroundColor: Palette.fill,
  },
  withLeading: { minHeight: 44, paddingLeft: 6, gap: 8 },
  pressed: { backgroundColor: Palette.line },
  selected: { backgroundColor: Palette.accentSoft },
  label: { fontWeight: "600", color: Palette.ink },
  labelSelected: { color: Palette.accentPressed, fontWeight: "600" },
  count: { color: Palette.inkSecondary },
});
