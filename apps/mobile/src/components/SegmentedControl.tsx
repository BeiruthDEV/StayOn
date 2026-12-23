import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

type SegmentedControlProps<T extends string> = {
  options: readonly T[];
  value: T;
  onChange: (option: T) => void;
};

/** Alternador de dois ou três segmentos: o escolhido vira uma pílula branca. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <View style={styles.track}>
      {options.map((option) => {
        const selected = option === value;

        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="tab"
            aria-selected={selected}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <AppText variant="captionMedium" color={selected ? 'onLight' : 'textDim'}>
              {option}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  segment: {
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
  },
  segmentSelected: {
    backgroundColor: colors.fillLight,
  },
});
