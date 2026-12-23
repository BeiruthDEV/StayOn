import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme';

type BottomFadeProps = {
  height: number;
  /** Opacidade no pé, de 0 a 1. */
  strength?: number;
};

/** Escurece o pé da tela para o conteúdo sumir aos poucos atrás do que flutua ali. */
export function BottomFade({ height, strength = 0.75 }: BottomFadeProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  return (
    <View style={[styles.root, { height }]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`e${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
            <Stop offset="0.6" stopColor={colors.background} stopOpacity={strength * 0.47} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={strength} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#e${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
