import { useState } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { AppText } from "@/components/ui/app-text";
import { MinTouchSize, Palette, Radius, Type } from "@/constants/theme";

/** A labelled input. The border turns red while typing, so focus is always visible. */
export function TextField({
  label,
  hint,
  error,
  style,
  multiline,
  onFocus,
  onBlur,
  ...rest
}: TextInputProps & {
  label?: string;
  /** Under the field, while there is no error. */
  hint?: string;
  error?: string | null;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      {label && <AppText variant="secondary" style={styles.label}>{label}</AppText>}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={Palette.inkTertiary}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          !!error && styles.invalid,
          style,
        ]}
        {...rest}
      />
      {error ? (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      ) : (
        hint && (
          <AppText variant="caption" tone="secondary">
            {hint}
          </AppText>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontWeight: "600", color: Palette.ink },
  input: {
    ...Type.body,
    color: Palette.ink,
    minHeight: MinTouchSize,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.control,
    backgroundColor: Palette.surface,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  multiline: { minHeight: 104 },
  focused: { borderColor: Palette.accent },
  invalid: { borderColor: Palette.danger },
});
