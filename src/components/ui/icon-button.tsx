import { Pressable, StyleSheet } from "react-native";

import { Icon, type IconName } from "@/components/ui/icon";
import { Palette, Radius } from "@/constants/theme";

/** An icon alone. The label is what a screen reader says: name the action. */
export function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  color = Palette.ink,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}>
      <Icon name={icon} size={22} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: Radius.control, alignItems: "center", justifyContent: "center" },
  pressed: { backgroundColor: Palette.fill },
  disabled: { opacity: 0.3 },
});
