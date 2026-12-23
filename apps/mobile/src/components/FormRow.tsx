import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { motion, spacing } from '@/theme';

import { AppText } from './AppText';

type FormRowProps = {
  label: string;
  value: string;
  /** Complemento apagado antes do valor, ex.: a duração. */
  detail?: string | undefined;
  open: boolean;
  invalid?: boolean;
  onToggle: () => void;
  /** Seletor que aparece embaixo quando a linha está aberta. */
  children: React.ReactNode;
};

/** Linha de formulário: mostra a escolha atual e só abre o seletor ao toque. */
export function FormRow({ label, value, detail, open, invalid = false, onToggle, children }: FormRowProps) {
  return (
    <View>
      <Pressable
        onPress={() => {
          Keyboard.dismiss();
          onToggle();
        }}
        accessibilityRole="button"
        accessibilityLabel={[label, detail, value].filter(Boolean).join(', ')}
        aria-expanded={open}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <AppText>{label}</AppText>
        <View style={styles.value}>
          {detail === undefined ? null : (
            <AppText variant="supporting" color="textDim">
              {detail}
            </AppText>
          )}
          <AppText
            color={invalid ? 'danger' : open ? 'accent' : 'textMuted'}
            style={styles.valueText}
          >
            {value}
          </AppText>
        </View>
      </Pressable>
      {open ? <View style={styles.panel}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xl,
    minHeight: 58,
  },
  value: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.lg,
  },
  valueText: {
    flexShrink: 1,
    textAlign: 'right',
  },
  panel: {
    paddingBottom: spacing.xxl,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
