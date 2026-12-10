import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ColorValue, StyleProp, ViewStyle } from "react-native";

import { Palette } from "@/constants/theme";

type SymbolNames = Exclude<SymbolViewProps["name"], string>;

// One name per meaning. SF Symbols on iOS, Material Symbols on Android and the
// web (a font shipped with the app, so it works offline on the court).
// Android names: fonts.google.com/icons. iOS names: the SF Symbols app.
const ICONS = {
  dashboard: { ios: "square.grid.2x2", android: "space_dashboard" },
  calendar: { ios: "calendar", android: "calendar_month" },
  exercises: { ios: "book", android: "menu_book" },
  video: { ios: "video", android: "videocam" },
  accounts: { ios: "person.2.badge.gearshape", android: "manage_accounts" },
  coach: { ios: "figure.pickleball", android: "sports" },
  profile: { ios: "person.crop.circle", android: "account_circle" },
  progress: { ios: "chart.line.uptrend.xyaxis", android: "trending_up" },
  signOut: { ios: "rectangle.portrait.and.arrow.right", android: "logout" },
  chevronRight: { ios: "chevron.right", android: "chevron_right" },
  chevronLeft: { ios: "chevron.left", android: "chevron_left" },
  chevronDown: { ios: "chevron.down", android: "expand_more" },
  moveUp: { ios: "arrow.up", android: "arrow_upward" },
  moveDown: { ios: "arrow.down", android: "arrow_downward" },
  add: { ios: "plus", android: "add" },
  newSession: { ios: "calendar.badge.plus", android: "event_available" },
  check: { ios: "checkmark", android: "check" },
  edit: { ios: "pencil", android: "edit" },
  delete: { ios: "trash", android: "delete" },
  password: { ios: "key", android: "key" },
  regenerate: { ios: "arrow.clockwise", android: "refresh" },
  photo: { ios: "photo", android: "photo" },
  addPerson: { ios: "person.badge.plus", android: "person_add" },
  success: { ios: "checkmark.circle.fill", android: "check_circle" },
  warning: { ios: "exclamationmark.triangle", android: "warning" },
  error: { ios: "exclamationmark.circle", android: "error" },
} as const satisfies Record<string, Required<Pick<SymbolNames, "ios" | "android">>>;

export type IconName = keyof typeof ICONS;

/** A decorative icon: give the label to the button or row around it. */
export function Icon({
  name,
  size = 20,
  color = Palette.inkSecondary,
  style,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
  style?: StyleProp<ViewStyle>;
}) {
  const { ios, android } = ICONS[name];
  return (
    <SymbolView
      name={{ ios, android, web: android }}
      size={size}
      tintColor={color}
      style={style}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    />
  );
}
