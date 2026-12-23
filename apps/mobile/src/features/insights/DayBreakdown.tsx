import { StyleSheet, View } from 'react-native';

import { AppText, Progress, SectionCard } from '@/components';
import { focusLabel } from '@/domain/focusSummary';
import {
  barPercent,
  completedCount,
  focusByLabel,
  peakSeconds,
  type FocusSessionRecord,
} from '@/domain/session';
import { colors, radius, spacing } from '@/theme';

/** Acima disso as bolinhas deixam de ajudar e fica só o texto. */
const MAX_DOTS = 14;

/** Onde o tempo do dia foi, e quantas sessões chegaram ao fim. */
export function DayBreakdown({ sessions }: { sessions: readonly FocusSessionRecord[] }) {
  if (sessions.length === 0) return null;

  const labels = focusByLabel(sessions).slice(0, 5);
  const peak = peakSeconds(labels);
  const done = completedCount(sessions);

  return (
    <>
      <SectionCard title="Onde foi o tempo">
        {labels.map((item) => (
          <View key={item.label} style={styles.row}>
            <View style={styles.labels}>
              <AppText numberOfLines={1} style={styles.name}>
                {item.label}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {focusLabel(item.seconds)}
              </AppText>
            </View>
            <View style={styles.bar}>
              <Progress percent={barPercent(item.seconds, peak)} />
            </View>
          </View>
        ))}
      </SectionCard>

      <View style={styles.outcomes}>
        {sessions.length <= MAX_DOTS ? (
          <View style={styles.dots} aria-hidden>
            {sessions.map((session, index) => (
              <View key={session.id} style={[styles.dot, index < done ? styles.full : styles.hollow]} />
            ))}
          </View>
        ) : null}
        <AppText variant="supporting" color="textMuted">
          {done} de {sessions.length} até o fim
        </AppText>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    marginBottom: spacing.xl,
  },
  labels: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xl,
    marginBottom: spacing.md,
  },
  name: {
    flex: 1,
    minWidth: 0,
  },
  bar: {
    flexDirection: 'row',
  },
  outcomes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing.section,
    paddingHorizontal: spacing.sm,
  },
  dots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  dot: {
    width: 11,
    height: 11,
    borderRadius: radius.pill,
  },
  full: {
    backgroundColor: colors.fillLight,
  },
  hollow: {
    borderWidth: 1.5,
    borderColor: colors.textDim,
  },
});
