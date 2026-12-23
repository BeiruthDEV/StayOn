import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, spacing } from '@/theme';

/** Exemplo de semana, em topo e altura percentuais, de segunda a domingo. */
const SHAPE: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 8], [12, 17], [92, 7]],
  [[12, 17], [50, 17], [92, 7]],
  [[0, 8], [12, 17], [50, 17], [92, 7]],
  [[12, 17], [50, 17], [92, 7]],
  [[0, 8], [12, 17], [92, 7]],
  [[18, 12], [92, 7]],
  [[74, 8], [92, 7]],
];

/** Semana apagada da primeira vez. É só desenho: não representa dado nenhum. */
export function GhostWeek() {
  const { height } = useWindowDimensions();

  return (
    <View style={[styles.root, { height: Math.min(220, height * 0.26) }]} aria-hidden>
      {SHAPE.map((pieces, day) => (
        <View key={day} style={styles.day}>
          {pieces.map(([top, height]) => (
            <View key={top} style={[styles.piece, { top: `${top}%`, height: `${height}%` }]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    marginTop: spacing.xl,
    marginHorizontal: -spacing.xs,
  },
  day: {
    flex: 1,
    marginHorizontal: '3%',
  },
  piece: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderRadius: 9,
    backgroundColor: colors.surfaceRaised,
  },
});
