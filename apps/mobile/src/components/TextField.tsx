import { useState } from 'react';
import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, fontFamily, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type TextFieldProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  /** Mensagem de erro exibida abaixo do campo. */
  error?: string | undefined;
  /** Texto de ajuda exibido abaixo do campo quando não há erro. */
  hint?: string;
  multiline?: boolean;
  maxLength?: number;
  keyboardType?: KeyboardTypeOptions;
  autoFocus?: boolean;
};

/** Campo de texto rotulado, com estado de erro. */
export function TextField({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  error,
  hint,
  multiline = false,
  maxLength,
  keyboardType,
  autoFocus = false,
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <AppText variant="overlineSmall" color="textDim" style={styles.label}>
        {label}
      </AppText>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        multiline={multiline}
        maxLength={maxLength}
        keyboardType={keyboardType}
        autoFocus={autoFocus}
        textAlignVertical={multiline ? 'top' : 'center'}
        accessibilityLabel={label}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        selectionColor={colors.accent}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          error !== undefined && styles.invalid,
        ]}
      />

      {error !== undefined ? (
        <AppText variant="caption" color="danger" accessibilityRole="alert" style={styles.helper}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textDim" style={styles.helper}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: spacing.xxl,
  },
  label: {
    marginBottom: spacing.md,
  },
  input: {
    height: 54,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.transparent,
    backgroundColor: colors.surfaceRaised,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
  multiline: {
    height: 'auto',
    minHeight: 92,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
    lineHeight: 22,
  },
  focused: {
    borderColor: colors.accent,
  },
  invalid: {
    borderColor: colors.dangerBorder,
  },
  helper: {
    marginTop: spacing.sm,
  },
});
