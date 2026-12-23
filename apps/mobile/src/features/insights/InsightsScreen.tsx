import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, HeroTitle, Screen } from '@/components';
import { rangeLabel, shiftDate, weekRange } from '@/domain/clock';
import { dayName, daySentence, focusLabel } from '@/domain/focusSummary';
import { focusByDay, sessionsOn, totalFocusSeconds } from '@/domain/session';
import { useClock } from '@/hooks/useClock';
import { useSessions } from '@/state';
import { spacing } from '@/theme';

import { DayBreakdown } from './DayBreakdown';
import { WeekBars } from './WeekBars';
import { WeekGoal } from './WeekGoal';
import { WeekReflection } from './WeekReflection';

/**
 * Tela Insights: quanto a pessoa focou. A semana fica em barras, e a barra
 * tocada manda no número grande e no que aparece embaixo.
 */
export function InsightsScreen() {
  const router = useRouter();
  const { sessions } = useSessions();
  const { today } = useClock();
  const [selected, setSelected] = useState(today);
  useEffect(() => setSelected(today), [today]);

  const { from, to } = weekRange(today);
  const week = Array.from({ length: 7 }, (_, index) => shiftDate(from, index));
  const days = focusByDay(sessions, week);
  const day = sessionsOn(sessions, selected);
  const first = sessions.length === 0;

  return (
    <Screen glow={0.9} bottomInset={spacing.section}>
      <AppText variant="supporting" color="textMuted" style={styles.header}>
        {rangeLabel(from, to)}
      </AppText>

      <HeroTitle max={52} tail={first ? 'Faça um foco.' : dayName(selected, today)}>
        {first ? 'Nada ainda.' : focusLabel(totalFocusSeconds(day))}
      </HeroTitle>
      <AppText variant="supporting" color="textMuted" style={styles.sentence}>
        {first ? 'Seu tempo aparece aqui.' : daySentence(sessions, week, selected, today)}
      </AppText>

      <View style={styles.chart}>
        <WeekBars days={days} selected={first ? '' : selected} today={today} onSelect={setSelected} />
      </View>

      {first ? (
        <Button label="Começar a focar" onPress={() => router.navigate('/focus')} />
      ) : (
        <>
          <DayBreakdown sessions={day} />
          <WeekGoal seconds={days.reduce((total, item) => total + item.seconds, 0)} />
          <WeekReflection week={from} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 32,
    marginBottom: spacing.lg,
  },
  sentence: {
    marginTop: spacing.xl,
  },
  chart: {
    marginTop: spacing.section,
    marginBottom: spacing.section,
  },
});
