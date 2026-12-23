import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, motion, radius } from '@/theme';

import { AmberGlass } from './AmberGlass';
import { AppText } from './AppText';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * `primary` é a ação principal da tela, acesa em âmbar — use uma por tela.
   * `secondary` tem o mesmo tamanho, em cinza translúcido.
   * `danger` confirma algo que não dá para desfazer.
   * `link` é texto âmbar que convida ao toque; `ghost` é texto neutro.
   */
  variant?: 'primary' | 'secondary' | 'danger' | 'link' | 'ghost';
  /** Ação ainda indisponível, ex.: formulário sem o que salvar. */
  disabled?: boolean;
  /** Conteúdo à esquerda do rótulo (ícone). */
  leading?: React.ReactNode;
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
  leading,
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

  const content = (
    <View style={styles.content}>
      {leading}
      <AppText
        variant="bodyStrong"
        color={disabled ? 'textDim' : variant === 'danger' ? 'onLight' : 'text'}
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
        pressed && styles.pressedSolid,
        style,
      ]}
    >
      <View style={[styles.surface, styles[variant], disabled && styles.disabled]}>
        {variant === 'primary' && !disabled ? <AmberGlass radius={HEIGHT / 2} /> : null}
        {content}
      </View>
    </Pressable>
  );
}

const HEIGHT = 54;

/** Leva os botões só de texto até o alvo de toque mínimo recomendado. */
const TEXT_HIT_SLOP = { top: 10, bottom: 10, left: 8, right: 8 } as const;

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: radius.pill,
  },
  surface: {
    height: HEIGHT,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // O fundo é o vidro âmbar.
  primary: {},
  secondary: {
    backgroundColor: colors.surfaceRaised,
  },
  danger: {
    backgroundColor: colors.dangerFill,
  },
  disabled: {
    backgroundColor: colors.surface,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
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
