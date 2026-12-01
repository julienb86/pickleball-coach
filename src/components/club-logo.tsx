import { Image } from "expo-image";
import type { ImageStyle, StyleProp } from "react-native";

// 212 x 174 px: keep it small on screen, or provide a larger file.
const LOGO = require("@/assets/images/club-logo.png");
const RATIO = 212 / 174;

/** The club logo, sized by its height. */
export function ClubLogo({ height, style }: { height: number; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={LOGO}
      style={[{ height, width: height * RATIO }, style]}
      contentFit="contain"
      accessibilityLabel="ALC Bouguenais, tennis et pickleball"
    />
  );
}
