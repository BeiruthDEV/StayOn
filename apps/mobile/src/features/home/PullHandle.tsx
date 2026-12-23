import { useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components';
import { colors, radius, spacing } from '@/theme';

/** Alça do pé da tela: puxar para cima, ou tocar, abre o dia inteiro. */
export function PullHandle({ onOpen }: { onOpen: () => void }) {
  const [y] = useState(() => new Animated.Value(0));

  const release = () =>
    Animated.spring(y, {
      toValue: 0,
      stiffness: 260,
      damping: 32,
      mass: 1,
      useNativeDriver: Platform.OS !== 'web',
    }).start();

  const pull = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => dy < -8 && -dy > Math.abs(dx),
    onPanResponderTerminationRequest: () => false,
    // Acompanha o dedo com resistência crescente.
    onPanResponderMove: (_, { dy }) => y.setValue(dy < 0 ? (dy * 60) / (60 - dy) : 0),
    onPanResponderRelease: (_, { dy, vy }) => {
      release();
      if (dy < -36 || vy < -0.4) onOpen();
    },
    onPanResponderTerminate: release,
  });

  return (
    <Animated.View style={[styles.root, { transform: [{ translateY: y }] }]} {...pull.panHandlers}>
      <Pressable onPress={onOpen} accessibilityRole="button" style={styles.button}>
        <View style={styles.grabber} />
        <AppText variant="captionMedium" color="textMuted">
          Ver o dia todo
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    // O resto da altura fica acima da alça, que descansa no pé da tela.
    marginTop: 'auto',
    alignItems: 'center',
    userSelect: 'none',
  },
  button: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.section,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.section,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
  },
});
