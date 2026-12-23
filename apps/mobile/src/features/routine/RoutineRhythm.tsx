import { StyleSheet, View } from 'react-native';

import { AppText, Progress, SectionCard } from '@/components';
import { rangeLabel } from '@/domain/clock';
import { formatDateLabel } from '@/domain/event';
import { percentOf, type Score, type WeekHistoryRow } from '@/domain/routine';
import { colors, radius, spacing } from '@/theme';

type RoutineRhythmProps = {
  /** Placar desta semana, contando só até hoje. */
  week: Score;
  /** Semanas anteriores, da mais recente para a mais antiga. */
  history: readonly WeekHistoryRow[];
};

/** Quanto da rotina foi cumprido, semana a semana. */
export function RoutineRhythm({ week, history }: RoutineRhythmProps) {
  const total = (
    <AppText variant="supporting" color="textMuted">
      {week.done} de {week.total} até hoje
    </AppText>
  );

  if (history.length === 0) {
    return (
      <SectionCard title="Sua semana" action={total}>
        <View style={styles.single}>
          <Progress percent={percentOf(week)} />
        </View>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Seu ritmo" action={total}>
      <View style={styles.weeks}>
        {[...history].reverse().map((row) => (
          <Week
            key={row.from}
            score={row.score}
            label={formatDateLabel(row.from).replace(' de ', ' ')}
            name={rangeLabel(row.from, row.to)}
          />
        ))}
        <Week score={week} label="agora" name="Esta semana, até hoje" current />
      </View>
    </SectionCard>
  );
}

type WeekProps = { score: Score; label: string; name: string; current?: boolean };

function Week({ score, label, name, current = false }: WeekProps) {
  const percent = percentOf(score);

  return (
    <View
      style={styles.week}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${name}: ${percent}%, ${score.done} de ${score.total}`}
    >
      <View style={styles.bar}>
        <View style={[styles.fill, current && styles.fillCurrent, { height: `${percent}%` }]} />
      </View>
      <AppText variant="captionMedium" style={styles.percent}>
        {percent}%
      </AppText>
      <AppText variant="caption" color="textDim" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  single: {
    flexDirection: 'row',
  },
  weeks: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  week: {
    flex: 1,
    alignItems: 'center',
  },
  bar: {
    alignSelf: 'stretch',
    height: 52,
    justifyContent: 'flex-end',
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
  },
  fill: {
    borderRadius: radius.sm,
    backgroundColor: colors.borderStrong,
  },
  fillCurrent: {
    backgroundColor: colors.fillLight,
  },
  percent: {
    marginTop: spacing.md,
  },
});
