import { Pressable, StyleSheet, View } from 'react-native';

import { AmberGlass, AppText } from '@/components';
import { EXTENSION_MINUTES } from '@/domain/focusSession';
import { Icon, type IconName } from '@/icons';
import { colors, motion, radius, spacing } from '@/theme';

type SessionControlsProps = {
  running: boolean;
  onToggleRunning: () => void;
  onExtend: () => void;
};

/**
 * Pausar e estender, ao alcance do polegar.
 *
 * Com o tempo correndo nada aqui é âmbar: o melhor a fazer é seguir focado.
 * Pausada, a sessão chama a pessoa de volta pelo botão de retomar.
 */
export function SessionControls({ running, onToggleRunning, onExtend }: SessionControlsProps) {
  return (
    <View style={styles.row}>
      <PillButton
        icon={running ? 'pause' : 'play'}
        label={running ? 'Pausar' : 'Retomar'}
        accessibilityLabel={running ? 'Pausar sessão' : 'Retomar sessão'}
        highlighted={!running}
        onPress={onToggleRunning}
      />
      <PillButton
        icon="timerPlus"
        label={`${EXTENSION_MINUTES} min`}
        accessibilityLabel={`Estender a sessão em ${EXTENSION_MINUTES} min`}
        onPress={onExtend}
      />
    </View>
  );
}

type PillButtonProps = {
  icon?: IconName;
  label: string;
  /** Precisa conter o texto visível, para o controle por voz encontrá-lo. */
  accessibilityLabel: string;
  highlighted?: boolean;
  /** Versão baixa, para o topo da tela. */
  compact?: boolean;
  onPress: () => void;
};

/** Pílula translúcida com ícone e texto, usada em toda a sessão. */
export function PillButton({
  icon,
  label,
  accessibilityLabel,
  highlighted = false,
  compact = false,
  onPress,
}: PillButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.pill,
        compact && styles.compact,
        highlighted && styles.highlighted,
        pressed && styles.pressed,
      ]}
    >
      {highlighted ? <AmberGlass radius={compact ? 22 : 28} /> : null}
      {icon ? (
        <Icon
          name={icon}
          size={18}
          strokeWidth={1.7}
          color={colors.text}
        />
      ) : null}
      <AppText
        variant={compact ? 'captionMedium' : 'bodyStrong'}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    height: 56,
    paddingHorizontal: 26,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  compact: {
    height: 44,
    paddingHorizontal: 15,
  },
  highlighted: {
    backgroundColor: colors.transparent,
  },
  pressed: {
    opacity: motion.pressedOpacity,
    transform: [{ scale: motion.pressedScale }],
  },
});
