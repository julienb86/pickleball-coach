import type { TextStyle } from 'react-native';

import { Club } from '@/constants/club';

// The type is the system font (SF Pro, Roboto): legible in daylight on the
// court, nothing to load. Its character comes from the scale below.

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** The width of a screen's content on the web, so lines stay readable. */
export const MaxContentWidth = 800;

// The design tokens of the screens. The app is light only (app.json
// userInterfaceStyle), so every color is set explicitly: a Text left without a
// color would follow the phone's dark mode. Brand colors come from Club.

export const Palette = {
  /** Main text. */
  ink: Club.black,
  /** Secondary text and icons at rest: 5.4:1 on the canvas. */
  inkSecondary: '#5f6670',
  /** Chevrons and placeholders, never body text. */
  inkTertiary: '#8a9099',
  /** Separators and input borders. */
  line: '#e3e5e8',
  /** Rows, groups and the header. */
  surface: '#ffffff',
  /** Screen background, behind the groups. */
  canvas: '#f4f5f7',
  /** A pressed row, or an unselected chip. */
  fill: '#eaecef',
  accent: Club.red,
  accentPressed: Club.redDark,
  accentSoft: Club.redLight,
  onAccent: '#ffffff',
  // Status colors carry a meaning: keep them apart from the brand.
  success: '#1e8e5a',
  warning: '#d97a00',
  danger: '#c0392b',
} as const;

/** Five sizes, two weights. Numbers that line up (scores, DUPR) add Numeric. */
export const Type = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '600', letterSpacing: -0.3 },
  section: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  secondary: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const satisfies Record<string, TextStyle>;

export const Numeric: TextStyle = { fontVariant: ['tabular-nums'] };

/** Controls (buttons, inputs), groups and cards, pills (chips, avatars). */
export const Radius = { control: 10, group: 14, pill: 999 } as const;

/** Rows and buttons stay at least this tall, for a thumb on the court. */
export const MinTouchSize = 48;
