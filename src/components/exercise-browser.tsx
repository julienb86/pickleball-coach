import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { Section } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { MinTouchSize, Palette, Radius } from "@/constants/theme";
import { LEVELS, PRINCIPLES, type LevelKey, type PrincipleKey } from "@/lib/exercise-library";
import { useLibrary, type LibraryExercise } from "@/lib/queries/exercises";

export type Shelf = { principle: PrincipleKey; level: LevelKey; label: string };

/**
 * Principle buttons, then level buttons, then what `children` renders for the
 * library exercises of that principle and level. Used to edit the library and
 * to pick exercises for a session.
 */
export function ExerciseBrowser({
  children,
}: {
  children: (exercises: LibraryExercise[], shelf: Shelf) => ReactNode;
}) {
  const library = useLibrary();
  const [principle, setPrinciple] = useState<PrincipleKey | null>(null);
  const [level, setLevel] = useState<LevelKey | null>(null);

  const principleLabel = PRINCIPLES.find((p) => p.key === principle)?.label;
  const levelLabel = LEVELS.find((l) => l.key === level)?.label;
  const shelfLabel = `${principleLabel}, ${levelLabel?.toLowerCase()}`;
  const exercises = (library.data ?? []).filter((e) => e.category === principle && e.difficulty === level);

  return (
    <View style={styles.container}>
      <Section title="Principe">
        <View style={styles.grid}>
          {PRINCIPLES.map((p) => (
            <Choice
              key={p.key}
              label={p.label}
              selected={p.key === principle}
              onPress={() => setPrinciple(p.key)}
              wide
            />
          ))}
        </View>
      </Section>

      {principle && (
        <Section title="Niveau">
          <View style={styles.row}>
            {LEVELS.map((l) => (
              <Choice key={l.key} label={l.label} selected={l.key === level} onPress={() => setLevel(l.key)} />
            ))}
          </View>
        </Section>
      )}

      {principle && level && (
        <Section title={shelfLabel}>
          {library.isPending && <ActivityIndicator color={Palette.inkSecondary} />}
          {library.isError && <Notice tone="danger">{library.error.message}</Notice>}
          {library.isSuccess && children(exercises, { principle, level, label: shelfLabel })}
        </Section>
      )}
    </View>
  );
}

function Choice({
  label,
  selected,
  onPress,
  wide = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Two per row (principles) rather than sharing the row (levels). */
  wide?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.choice,
        wide ? styles.wide : styles.shared,
        selected ? styles.choiceSelected : pressed && styles.choicePressed,
      ]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}>
      <AppText variant="secondary" style={[styles.choiceText, selected && styles.choiceTextSelected]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: 24 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  choice: {
    minHeight: MinTouchSize,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radius.control,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.line,
    alignItems: "center",
    justifyContent: "center",
  },
  wide: { flexBasis: "47%", flexGrow: 1 },
  shared: { flex: 1 },
  choicePressed: { backgroundColor: Palette.fill },
  choiceSelected: { backgroundColor: Palette.accentSoft, borderColor: Palette.accent },
  choiceText: { color: Palette.ink, fontWeight: "600", textAlign: "center" },
  choiceTextSelected: { color: Palette.accentPressed },
});
