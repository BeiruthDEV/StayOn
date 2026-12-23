import { StyleSheet, View } from 'react-native';

import { AppText, Card, Progress } from '@/components';
import { focusLabel } from '@/domain/focusSummary';
import { WEEKLY_FOCUS_TARGET } from '@/domain/weeklyReview';
import { spacing } from '@/theme';

/** A semana contra a meta, numa barra só. */
export function WeekGoal({ seconds }: { seconds: number }) {
  const missing = WEEKLY_FOCUS_TARGET - seconds;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <AppText variant="sectionTitle">Semana</AppText>
        <AppText>
          {focusLabel(seconds)} de {focusLabel(WEEKLY_FOCUS_TARGET)}
        </AppText>
      </View>
      <View style={styles.bar}>
        <Progress percent={(100 * seconds) / WEEKLY_FOCUS_TARGET} tone="accent" />
      </View>
      <AppText variant="caption" color="textDim">
        {missing > 0 ? `Faltam ${focusLabel(missing)} para a meta.` : 'Meta da semana cumprida.'}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.screen,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.xl,
  },
  bar: {
    flexDirection: 'row',
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
});
