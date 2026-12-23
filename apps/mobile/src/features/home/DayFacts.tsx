import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card } from '@/components';
import type { CalendarEvent } from '@/domain/event';
import { durationLabel } from '@/domain/usage';
import { motion, spacing } from '@/theme';

type DayFactsProps = {
  /** Sessões de foco encerradas hoje. */
  sessions: number;
  /** Segundos focados hoje. */
  seconds: number;
  event: CalendarEvent | undefined;
  onSeeInsights: () => void;
  onSeeDates: () => void;
};

/** Foco de hoje e próxima data, lado a lado. */
export function DayFacts({ sessions, seconds, event, onSeeInsights, onSeeDates }: DayFactsProps) {
  return (
    <View style={styles.row}>
      <Fact
        label="Foco hoje"
        value={durationLabel(seconds)}
        detail={sessions === 0 ? 'nenhuma sessão' : `${sessions} ${sessions === 1 ? 'sessão' : 'sessões'}`}
        onPress={onSeeInsights}
      />
      {event ? (
        <Fact
          label={event.countdown.charAt(0).toUpperCase() + event.countdown.slice(1)}
          value={event.title}
          detail={[event.dateLabel, event.meta].filter(Boolean).join(' · ')}
          onPress={onSeeDates}
        />
      ) : null}
    </View>
  );
}

type FactProps = { label: string; value: string; detail: string; onPress: () => void };

function Fact({ label, value, detail, onPress }: FactProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.fact, pressed && styles.pressed]}
    >
      <Card style={styles.card}>
        <AppText variant="caption" color="textMuted">
          {label}
        </AppText>
        <AppText variant="title" numberOfLines={3}>
          {value}
        </AppText>
        <AppText variant="caption" color="textDim">
          {detail}
        </AppText>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  fact: {
    flex: 1,
  },
  card: {
    flexGrow: 1,
    padding: spacing.xxl,
    gap: spacing.xs,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
