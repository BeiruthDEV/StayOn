import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText, Button, HeroTitle } from '@/components';
import { colors, fontFamily, spacing } from '@/theme';

type EmptyDayProps = {
  onAdd: (title: string) => void;
  onCreateHabit: () => void;
};

/** Dia sem nada marcado: uma pergunta e o lugar de responder. */
export function EmptyDay({ onAdd, onCreateHabit }: EmptyDayProps) {
  const [title, setTitle] = useState('');
  const ready = title.trim() !== '';

  const submit = () => {
    if (ready) onAdd(title);
  };

  return (
    <View style={styles.root}>
      <HeroTitle>O que importa hoje?</HeroTitle>
      <AppText color="textMuted" style={styles.detail}>
        Escreva uma coisa só. O resto pode esperar.
      </AppText>

      <TextInput
        value={title}
        onChangeText={setTitle}
        onSubmitEditing={submit}
        placeholder="Minha prioridade é…"
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.accent}
        maxLength={80}
        returnKeyType="done"
        accessibilityLabel="O que importa hoje?"
        style={[styles.input, ready && styles.inputReady]}
      />

      <View style={styles.actions}>
        {ready ? (
          <Button label="Adicionar" onPress={submit} />
        ) : (
          <Button label="Criar um hábito" variant="secondary" onPress={onCreateHabit} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    marginTop: spacing.section,
  },
  detail: {
    marginTop: spacing.xxl,
  },
  input: {
    height: 60,
    marginTop: spacing.section,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderStrong,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 22,
    // Na web o contorno do navegador brigaria com a linha.
    outlineWidth: 0,
  },
  inputReady: {
    borderBottomColor: colors.accent,
  },
  actions: {
    flexDirection: 'row',
    marginTop: spacing.section,
  },
});
