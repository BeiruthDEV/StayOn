import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

type GlassRimProps = {
  width: number;
  height: number;
  radius: number;
  strong: boolean;
};

/**
 * Fio de luz na borda do vidro: acende em dois cantos e some entre eles. A lente
 * ainda guarda um calor âmbar embaixo, vindo da aba atual.
 */
export function GlassRim({ width, height, radius, strong }: GlassRimProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const light = strong ? 0.34 : 0.38;

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={colors.glassRim} stopOpacity={light} />
          <Stop offset="0.4" stopColor={colors.glassRim} stopOpacity={light * 0.2} />
          <Stop offset="0.65" stopColor={colors.glassRim} stopOpacity={light * 0.15} />
          <Stop offset="1" stopColor={colors.glassRim} stopOpacity={light * 0.75} />
        </LinearGradient>
        <LinearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.glassRim} stopOpacity={strong ? 0.08 : 0.07} />
          <Stop offset="0.45" stopColor={colors.glassRim} stopOpacity={0} />
          <Stop offset="1" stopColor={colors.glassRim} stopOpacity={strong ? 0.03 : 0.02} />
        </LinearGradient>
        <RadialGradient id={`a${id}`} cx="0.5" cy="1" r="0.8">
          <Stop offset="0" stopColor={colors.accent} stopOpacity={0.12} />
          <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} rx={radius} fill={`url(#l${id})`} />
      {strong ? <Rect width={width} height={height} rx={radius} fill={`url(#a${id})`} /> : null}
      <Rect
        x={0.5}
        y={0.5}
        width={Math.max(0, width - 1)}
        height={height - 1}
        rx={radius - 0.5}
        fill="none"
        stroke={`url(#b${id})`}
        strokeWidth={1}
      />
    </Svg>
  );
}
