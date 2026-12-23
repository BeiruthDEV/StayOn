import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, gradients, motion, radius, shadows } from '@/theme';

import { AppText } from './AppText';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * `primary` é a ação principal da tela, em âmbar — use uma por tela.
   * `secondary` tem o mesmo tamanho, só com contorno.
   * `danger` confirma algo que não dá para desfazer.
   * `link` é texto âmbar que convida ao toque; `ghost` é texto neutro.
   */
  variant?: 'primary' | 'secondary' | 'danger' | 'link' | 'ghost';
  /** Ação ainda indisponível, ex.: formulário sem o que salvar. */
  disabled?: boolean;
  /** Conteúdo à direita do rótulo (ícone). */
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** Botão de ação. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  trailing,
  style,
}: ButtonProps) {
  if (variant === 'ghost' || variant === 'link') {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        hitSlop={TEXT_HIT_SLOP}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        style={({ pressed }) => [styles.textOnly, pressed && styles.pressed, style]}
      >
        <AppText variant="captionMedium" color={variant === 'link' ? 'accent' : 'textMuted'}>
          {label}
        </AppText>
      </Pressable>
    );
  }

  const highlighted = variant === 'primary' && !disabled;
  const content = (
    <View style={styles.content}>
      <AppText
        variant="bodyStrong"
        color={disabled ? 'textDim' : variant === 'secondary' ? 'text' : 'onLight'}
      >
        {label}
      </AppText>
      {trailing}
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.wrapper,
        highlighted && shadows.cta,
        pressed && styles.pressedSolid,
        style,
      ]}
    >
      {highlighted ? (
        <LinearGradient colors={gradients.cta} style={[styles.surface, styles.primary]}>
          {content}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.surface,
            variant === 'danger' && styles.danger,
            variant === 'secondary' && styles.secondary,
            disabled && styles.disabled,
          ]}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

/** Leva os botões só de texto até o alvo de toque mínimo recomendado. */
const TEXT_HIT_SLOP = { top: 10, bottom: 10, left: 8, right: 8 } as const;

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: radius.md,
  },
  surface: {
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    borderTopWidth: 1,
    borderTopColor: colors.accentHighlight,
  },
  secondary: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  danger: {
    backgroundColor: colors.dangerFill,
  },
  disabled: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  textOnly: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
  pressedSolid: {
    opacity: 0.93,
    transform: [{ scale: motion.pressedScale }],
  },
});
