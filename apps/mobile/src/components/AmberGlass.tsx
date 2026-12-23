import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

type AmberGlassProps = {
  /** Metade da altura do botão: a curva do fio de luz segue a da pílula. */
  radius: number;
};

/**
 * Fundo da ação principal: vidro escuro com uma luz âmbar acesa por dentro. A
 * cor chama o olhar pela luz, como o "agora", e não por uma chapa de tinta.
 * Fica atrás do rótulo, num botão com posição relativa.
 */
export function AmberGlass({ radius }: AmberGlassProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  return (
    <View style={[styles.glow, { borderRadius: radius }]} aria-hidden>
      <View style={[styles.glass, { borderRadius: radius }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={`g${id}`} cx="0.5" cy="1.1" r="0.75">
              <Stop offset="0" stopColor={colors.accent} stopOpacity={0.62} />
              <Stop offset="0.55" stopColor={colors.accent} stopOpacity={0.24} />
              <Stop offset="1" stopColor={colors.accent} stopOpacity={0.06} />
            </RadialGradient>
            <LinearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.accent} stopOpacity={0.95} />
              <Stop offset="0.4" stopColor={colors.accent} stopOpacity={0.4} />
              <Stop offset="0.65" stopColor={colors.accent} stopOpacity={0.35} />
              <Stop offset="1" stopColor={colors.accent} stopOpacity={0.85} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#g${id})`} />
          {/* Metade do traço cai fora e é cortada: sobra um fio de 1 px. */}
          <Rect
            width="100%"
            height="100%"
            rx={radius}
            fill="none"
            stroke={`url(#r${id})`}
            strokeWidth={2.4}
          />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: {
    ...StyleSheet.absoluteFillObject,
    pointerEvents: 'none',
    // Sem isto, na web, ele cobre um ícone que seja filho direto do botão.
    zIndex: -1,
    boxShadow: `0 6px 28px ${colors.accent}2E`,
  },
  glass: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
    backgroundColor: colors.accentGlass,
  },
});
