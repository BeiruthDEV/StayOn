import { BlurView } from 'expo-blur';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import type { GlassProps } from './Glass.types';
import { GlassRim } from './GlassRim';

/** Vidro no aplicativo: desfoque do sistema, véu e luz na borda. */
export function Glass({ width, height, radius, lens = false }: GlassProps) {
  return (
    <View style={[styles.root, { width, height, borderRadius: radius }]} pointerEvents="none">
      {/* A lente já fica sobre o vidro da barra; desfocar de novo só custaria. */}
      {lens ? null : (
        <BlurView
          intensity={45}
          tint="dark"
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: lens ? colors.glassLens : colors.glass },
        ]}
      />
      <GlassRim width={width} height={height} radius={radius} strong={lens} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
  },
});
