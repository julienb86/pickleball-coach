import { Children, Fragment, isValidElement, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Icon } from "@/components/ui/icon";
import { MinTouchSize, Palette, Radius } from "@/constants/theme";

/**
 * Rows on one white surface, set apart by hairlines rather than separate
 * cards: a list reads as one thing.
 */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(isValidElement);
  if (rows.length === 0) return null;

  return (
    <View style={styles.section}>
      {title && (
        <AppText variant="section" accessibilityRole="header">
          {title}
        </AppText>
      )}
      <View style={styles.group}>
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 && <View style={styles.separator} />}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

/** A row of a ListGroup. With onPress it shows a chevron and opens something. */
export function ListRow({
  title,
  subtitle,
  detail,
  leading,
  trailing,
  onPress,
  disabled = false,
  compact = false,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string;
  /** Under the subtitle: a status, a list of sessions… */
  detail?: ReactNode;
  /** An avatar or an icon. */
  leading?: ReactNode;
  /** A value or a small button on the right, before the chevron. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Shown but not choosable (a session taken by another coach). */
  disabled?: boolean;
  /** Without side padding: a row inside a card or a folded section. */
  compact?: boolean;
  accessibilityLabel?: string;
}) {
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <AppText variant="bodyStrong">{title}</AppText>
        {subtitle && (
          <AppText variant="secondary" tone="secondary">
            {subtitle}
          </AppText>
        )}
        {detail}
      </View>
      {trailing}
      {onPress && !disabled && <Icon name="chevronRight" size={18} color={Palette.inkTertiary} />}
    </>
  );
  const rowStyle = [styles.row, compact && styles.compact, disabled && styles.disabled];

  if (!onPress) return <View style={rowStyle}>{content}</View>;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [rowStyle, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

/**
 * A row of a ListGroup that unfolds in place. Its content is mounted (and its
 * data loaded) only once opened.
 */
export function Disclosure({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={count ? `${title}, ${count}` : title}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <AppText variant="bodyStrong" style={styles.text}>
          {title}
        </AppText>
        {!!count && <CountBadge count={count} />}
        <Icon
          name="chevronDown"
          size={20}
          color={Palette.inkTertiary}
          style={open ? styles.chevronOpen : undefined}
        />
      </Pressable>
      {open && <View style={styles.disclosureBody}>{children}</View>}
    </View>
  );
}

/** Something waiting for action: accounts to approve, slots without a coach. */
export function CountBadge({ count }: { count: number }) {
  return (
    <View style={styles.badge}>
      <AppText variant="caption" tone="onAccent" numeric style={styles.badgeText}>
        {count}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  group: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.group,
    overflow: "hidden",
  },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: Palette.line, marginLeft: 16 },
  row: {
    minHeight: MinTouchSize + 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  compact: { minHeight: MinTouchSize, paddingHorizontal: 0, paddingVertical: 8 },
  pressed: { backgroundColor: Palette.fill },
  disabled: { opacity: 0.45 },
  text: { flex: 1, gap: 2 },
  chevronOpen: { transform: [{ rotate: "180deg" }] },
  disclosureBody: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: Radius.pill,
    paddingHorizontal: 7,
    // Red like the tab badge, and white on it stays readable (orange would not).
    backgroundColor: Palette.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontWeight: "600" },
});
