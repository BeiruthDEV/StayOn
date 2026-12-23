import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

type AmbientProps = {
  /** Intensidade da luz, de 0 a 1. A sessão em andamento acende mais. */
  strength?: number;
};

/**
 * Luz difusa atrás do conteúdo: âmbar à direita e um frio quase preto à
 * esquerda. Os dois círculos morrem antes das bordas, para não aparecer corte
 * no encontro com o cabeçalho e com a barra de abas.
 */
export function Ambient({ strength = 0.5 }: AmbientProps) {
  // Cada tela precisa dos próprios ids: na web, um gradiente definido numa aba
  // escondida deixa de valer para as outras.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  return (
    <View style={styles.root} pointerEvents="none" aria-hidden>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={`q${id}`} cx="1" cy="0.4" r="0.4">
            <Stop offset="0" stopColor={colors.accent} stopOpacity={0.3 * strength} />
            <Stop offset="0.5" stopColor={colors.accent} stopOpacity={0.09 * strength} />
            <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`f${id}`} cx="0" cy="0.66" r="0.34">
            <Stop offset="0" stopColor={COOL} stopOpacity={0.3 * strength} />
            <Stop offset="0.5" stopColor={COOL} stopOpacity={0.1 * strength} />
            <Stop offset="1" stopColor={COOL} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#f${id})`} />
        <Rect width="100%" height="100%" fill={`url(#q${id})`} />
      </Svg>
    </View>
  );
}

/** Contraponto frio do âmbar. Só existe como luz de fundo. */
const COOL = '#3E6A78';

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
  },
});
