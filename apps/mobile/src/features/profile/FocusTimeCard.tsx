import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Sheet, TextField } from '@/components';
import { usePreferences } from '@/state';
import { colors, motion, radius, spacing } from '@/theme';

const PRESETS = [25, 45, 60];

/** Quanto dura o foco quando não há bloco planejado. */
export function FocusTimeCard() {
  const { preferences, setSessionMinutes } = usePreferences();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);

  const current = preferences.sessionMinutes;
  const custom = !PRESETS.includes(current);

  const openCustom = () => {
    setMinutes(String(current));
    setError(undefined);
    setOpen(true);
  };

  const save = () => {
    const parsed = Number(minutes);
    if (!Number.isInteger(parsed) || parsed < 5 || parsed > 180) {
      setError('Escolha entre 5 e 180 minutos');
      return;
    }
    setSessionMinutes(parsed);
    setOpen(false);
  };

  return (
    <Card style={styles.card}>
      <AppText variant="sectionTitle">Tempo de foco</AppText>
      <AppText variant="caption" color="textDim">
        Em minutos, quando não há bloco na agenda
      </AppText>

      <View style={styles.row} accessibilityRole="radiogroup">
        {PRESETS.map((preset) => (
          <Choice
            key={preset}
            label={String(preset)}
            selected={current === preset}
            onPress={() => setSessionMinutes(preset)}
          />
        ))}
        <Choice label={custom ? String(current) : 'Outro'} selected={custom} onPress={openCustom} />
      </View>

      <Sheet
        visible={open}
        title="Tempo de foco"
        onClose={() => setOpen(false)}
        footer={<Button label="Salvar" onPress={save} />}
      >
        <TextField
          label="Minutos"
          value={minutes}
          onChangeText={(text) => {
            setMinutes(text);
            setError(undefined);
          }}
          error={error}
          keyboardType="number-pad"
          maxLength={3}
        />
      </Sheet>
    </Card>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      aria-checked={selected}
      style={({ pressed }) => [styles.choice, selected && styles.selected, pressed && styles.pressed]}
    >
      <AppText variant="bodyStrong" color={selected ? 'onLight' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.screen,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xxl,
  },
  choice: {
    flex: 1,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: colors.fillLight,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
