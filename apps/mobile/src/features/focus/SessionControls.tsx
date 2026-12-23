import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components';
import { Icon, type IconName } from '@/icons';
import { colors, motion, radius, spacing } from '@/theme';

type SessionControlsProps = {
  running: boolean;
  onToggleRunning: () => void;
  onExtend: () => void;
  onFinish: () => void;
};

/**
 * Pausar, encerrar e estender — a barra de controles da sessão.
 *
 * Com o tempo correndo nada aqui é âmbar: o melhor a fazer é seguir focado.
 * Pausada, a sessão chama a pessoa de volta pelo botão de retomar.
 */
export function SessionControls({
  running,
  onToggleRunning,
  onExtend,
  onFinish,
}: SessionControlsProps) {
  return (
    <View style={styles.row}>
      <RoundButton
        highlighted={!running}
        name={running ? 'pause' : 'play'}
        label={running ? 'Pausar sessão' : 'Retomar sessão'}
        onPress={onToggleRunning}
      />

      <Button
        label="Encerrar antes"
        variant="secondary"
        onPress={onFinish}
        style={styles.finish}
        trailing={<Icon name="stop" size={15} strokeWidth={1.8} color={colors.text} />}
      />

      <RoundButton name="timerPlus" label="Estender a sessão" onPress={onExtend} />
    </View>
  );
}

function RoundButton({
  name,
  label,
  highlighted = false,
  onPress,
}: {
  name: IconName;
  label: string;
  highlighted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.round,
        highlighted && styles.roundHighlighted,
        pressed && styles.pressed,
      ]}
    >
      <Icon
        name={name}
        size={20}
        strokeWidth={1.7}
        color={highlighted ? colors.onLight : colors.textMuted}
      />
    </Pressable>
  );
}

const ROUND_SIZE = 52;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    // Em 320 px, um vão maior quebra "Encerrar antes" em duas linhas.
    gap: spacing.md,
  },
  round: {
    width: ROUND_SIZE,
    height: ROUND_SIZE,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundHighlighted: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  finish: {
    flex: 1,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
