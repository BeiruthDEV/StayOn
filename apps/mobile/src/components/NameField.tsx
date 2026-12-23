import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { colors, fontFamily, spacing } from '@/theme';

import { AppText } from './AppText';

type NameFieldProps = {
  /** Usado como texto de apoio e como nome para o leitor de tela. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onFocus?: () => void;
  /** Confirmar pelo teclado. */
  onSubmit?: () => void;
  error?: string | undefined;
  ref?: Ref<TextInput>;
};

/** Nome do que está sendo criado, em destaque no topo do formulário. */
export function NameField({ label, value, onChangeText, onFocus, onSubmit, error, ref }: NameFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.root}>
      <View style={[styles.line, focused && styles.focused]}>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          placeholder={label}
          placeholderTextColor={colors.textFaint}
          accessibilityLabel={label}
          maxLength={60}
          returnKeyType="done"
          selectionColor={colors.accent}
          style={styles.input}
        />
      </View>
      {error === undefined ? null : (
        <AppText variant="caption" color="danger" accessibilityRole="alert" style={styles.error}>
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    marginBottom: spacing.section,
  },
  line: {
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  focused: {
    borderColor: colors.accent,
  },
  input: {
    height: 60,
    padding: 0,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 28,
    letterSpacing: -0.6,
  },
  error: {
    marginTop: spacing.md,
  },
});
