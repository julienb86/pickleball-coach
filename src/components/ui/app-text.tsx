import { Text, type TextProps } from "react-native";

import { Numeric, Palette, Type } from "@/constants/theme";

const TONES = {
  default: Palette.ink,
  secondary: Palette.inkSecondary,
  accent: Palette.accent,
  onAccent: Palette.onAccent,
  success: Palette.success,
  danger: Palette.danger,
} as const;

export type TextTone = keyof typeof TONES;

/** Text on the type scale, always with an explicit color (the app is light only). */
export function AppText({
  variant = "body",
  tone = "default",
  numeric = false,
  style,
  ...rest
}: TextProps & {
  variant?: keyof typeof Type;
  tone?: TextTone;
  /** Digits of equal width, for scores and levels that line up. */
  numeric?: boolean;
}) {
  return <Text style={[Type[variant], { color: TONES[tone] }, numeric && Numeric, style]} {...rest} />;
}
