import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Checkbox, SectionCard } from '@/components';
import type { Habit } from '@/domain/habit';
import { colors, motion, radius, spacing } from '@/theme';

type TodayHabitsProps = {
  habits: readonly Habit[];
  onToggleHabit: (habit: Habit) => void;
  onSeeAll: () => void;
};

/** Hábitos ativos em pílulas: um toque marca, outro desmarca. */
export function TodayHabits({ habits, onToggleHabit, onSeeAll }: TodayHabitsProps) {
  return (
    <SectionCard
      title="Hábitos de hoje"
      action={<Button label="Ver todos" variant="link" onPress={onSeeAll} />}
    >
      {habits.length === 0 ? (
        <AppText variant="supporting" color="textMuted">
          Nenhum hábito ativo. Toque em Ver todos para criar ou retomar um.
        </AppText>
      ) : (
        <View style={styles.pills}>
          {habits.map((habit) => (
            <Pressable
              key={habit.id}
              onPress={() => onToggleHabit(habit)}
              accessibilityRole="checkbox"
              aria-checked={habit.done}
              style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
            >
              <Checkbox checked={habit.done} />
              <AppText variant="supporting" color={habit.done ? 'textDim' : 'text'} style={styles.name}>
                {habit.name}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 44,
    maxWidth: '100%',
    paddingVertical: spacing.md,
    paddingLeft: spacing.xl,
    paddingRight: spacing.xxl,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  name: {
    flexShrink: 1,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
