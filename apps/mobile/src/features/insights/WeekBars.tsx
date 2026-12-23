import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components';
import { focusLabel } from '@/domain/focusSummary';
import { barPercent, peakSeconds, type DailyFocus } from '@/domain/session';
import { colors, motion, radius, spacing } from '@/theme';

type WeekBarsProps = {
  days: readonly DailyFocus[];
  /** Data escolhida, YYYY-MM-DD. */
  selected: string;
  today: string;
  onSelect: (date: string) => void;
};

/** A semana em barras. Tocar numa delas mostra aquele dia. */
export function WeekBars({ days, selected, today, onSelect }: WeekBarsProps) {
  const peak = peakSeconds(days);

  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Dia da semana">
      {days.map((day) => {
        const active = day.date === selected;
        const future = day.date > today;
        return (
          <Pressable
            key={day.date}
            onPress={() => onSelect(day.date)}
            disabled={future}
            accessibilityRole="radio"
            aria-checked={active}
            aria-disabled={future}
            accessibilityLabel={`${day.label}, ${focusLabel(day.seconds)}`}
            style={({ pressed }) => [styles.column, pressed && styles.pressed]}
          >
            <View style={styles.track}>
              <View
                style={[
                  styles.bar,
                  day.seconds === 0 && styles.empty,
                  active && styles.active,
                  { height: Math.max(8, (barPercent(day.seconds, peak) * HEIGHT) / 100) },
                ]}
              />
            </View>
            <AppText
              variant={active ? 'captionStrong' : 'caption'}
              color={active ? 'accent' : future ? 'textFaint' : 'textDim'}
            >
              {day.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const HEIGHT = 140;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  column: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.md,
  },
  track: {
    height: HEIGHT,
    justifyContent: 'flex-end',
  },
  bar: {
    width: 26,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
  },
  empty: {
    backgroundColor: colors.surfaceRaised,
  },
  active: {
    backgroundColor: colors.accent,
    boxShadow: `0 0 22px ${colors.accent}73`,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
