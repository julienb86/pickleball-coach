import { StyleSheet, View, type ColorValue } from "react-native";
import type { Href } from "expo-router";
import type { TabsScreenOptions } from "expo-router/js-tabs";

import { HeaderAvatar, HeaderLogo, headerStyle, headerTintColor } from "@/components/header-avatar";
import { SignOutButton } from "@/components/sign-out-button";
import { Icon, type IconName } from "@/components/ui/icon";
import { Palette } from "@/constants/theme";

/** The header and tab bar shared by the coach and player tabs. */
export function tabScreenOptions(profileHref: Href): TabsScreenOptions {
  return {
    headerTitle: () => <HeaderLogo />,
    headerTitleAlign: "center",
    headerStyle,
    headerTintColor,
    headerLeft: () => <HeaderAvatar profileHref={profileHref} />,
    headerLeftContainerStyle: { paddingLeft: 16 },
    headerRight: () => <SignOutButton />,
    headerRightContainerStyle: { paddingRight: 16 },
    tabBarActiveTintColor: Palette.accent,
    tabBarInactiveTintColor: Palette.inkSecondary,
    tabBarStyle: { backgroundColor: Palette.surface, borderTopColor: Palette.line },
    // Icon above its label at every width, so the court line sits the same everywhere.
    tabBarLabelPosition: "below-icon",
    sceneStyle: { backgroundColor: Palette.canvas },
  };
}

/**
 * The tab icon. The active tab carries a short red line above its icon: the
 * court line of the header, repeated where you are.
 */
export function tabIcon(name: IconName) {
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return (
      <View>
        {focused && <View style={styles.courtLine} />}
        <Icon name={name} size={24} color={color} />
      </View>
    );
  }
  return TabIcon;
}

const styles = StyleSheet.create({
  courtLine: {
    position: "absolute",
    top: -7,
    alignSelf: "center",
    width: 18,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Palette.accent,
  },
});
