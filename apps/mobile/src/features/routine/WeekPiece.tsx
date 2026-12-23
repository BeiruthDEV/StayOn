import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import type { PieceState } from '@/domain/weekWeave';
import { colors, motion } from '@/theme';

type WeekPieceProps = {
  state: PieceState;
  top: number;
  height: number;
};

/** Um bloco da semana. Ao ser cumprido, acende em branco. */
export function WeekPiece({ state, top, height }: WeekPieceProps) {
  const done = state === 'done';
  const [light] = useState(() => new Animated.Value(done ? 1 : 0));

  useEffect(() => {
    Animated.timing(light, {
      toValue: done ? 1 : 0,
      duration: motion.base,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [done, light]);

  return (
    <View style={[styles.piece, { top, height }, !done && styles[state]]}>
      <Animated.View style={[styles.light, { opacity: light }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderRadius: 9,
  },
  pending: {
    backgroundColor: colors.piece,
  },
  now: {
    backgroundColor: colors.accent,
    boxShadow: `0 0 22px ${colors.accent}8C`,
  },
  missed: {
    borderWidth: 1.3,
    borderColor: colors.borderStrong,
  },
  light: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 9,
    backgroundColor: colors.fillLight,
  },
});
