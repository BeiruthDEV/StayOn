import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, ListRow, SectionCard } from '@/components';
import type { PlanEntry } from '@/domain/dayPlan';
import { Icon } from '@/icons';
import { colors, motion, spacing } from '@/theme';

type BeforeNowProps = {
  entries: readonly PlanEntry[];
  onPress: (entry: PlanEntry) => void;
};

/** O que já passou, recolhido numa linha que abre ao toque. */
export function BeforeNow({ entries, onPress }: BeforeNowProps) {
  const [open, setOpen] = useState(false);
  if (entries.length === 0) return null;

  const done = entries.filter((entry) => entry.state === 'done').length;
  const late = entries.length - done;
  const summary = [
    done > 0 ? `${done} ${done === 1 ? 'feito' : 'feitos'}` : '',
    late > 0 ? `${late} ${late === 1 ? 'ficou' : 'ficaram'} para trás` : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={styles.root}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        aria-expanded={open}
        hitSlop={8}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
      >
        <AppText variant="caption" color="textDim">
          {summary}
        </AppText>
        <View style={open ? styles.up : styles.down}>
          <Icon name="chevronRight" size={14} strokeWidth={1.8} color={colors.textDim} />
        </View>
      </Pressable>

      {open ? (
        <View style={styles.list}>
          <SectionCard rows>
            {entries.map((entry) => (
              <ListRow
                key={entry.key}
                title={entry.title}
                completed={entry.state === 'done'}
                onPress={() => onPress(entry)}
                leading={
                  <AppText variant="overline" color="textDim">
                    {entry.start}
                  </AppText>
                }
                trailing={
                  entry.state === 'done' ? (
                    <Icon name="check" size={17} strokeWidth={2} color={colors.textMuted} />
                  ) : (
                    <AppText variant="caption" color="textDim">
                      ficou para trás
                    </AppText>
                  )
                }
              />
            ))}
          </SectionCard>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    marginTop: spacing.xl,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    minHeight: 28,
  },
  up: {
    transform: [{ rotate: '-90deg' }],
  },
  down: {
    transform: [{ rotate: '90deg' }],
  },
  list: {
    marginTop: spacing.lg,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
