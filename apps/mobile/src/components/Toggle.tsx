import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { colors, motion, radius } from '@/theme';

const TRAVEL = 19;

/** Desenho da chave liga e desliga. O toque e o papel são da linha que a contém. */
export function Toggle({ on }: { on: boolean }) {
  const [x] = useState(() => new Animated.Value(on ? TRAVEL : 0));

  useEffect(() => {
    Animated.timing(x, {
      toValue: on ? TRAVEL : 0,
      duration: motion.base,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [on, x]);

  return (
    <View style={[styles.track, on && styles.on]}>
      <Animated.View style={[styles.knob, { transform: [{ translateX: x }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 48,
    height: 29,
    padding: 2.5,
    borderRadius: radius.pill,
    backgroundColor: colors.toggleOff,
  },
  on: {
    backgroundColor: colors.accent,
  },
  knob: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.fillLight,
  },
});
