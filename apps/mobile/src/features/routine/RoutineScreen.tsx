import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, HeroTitle, IconButton, Screen } from '@/components';
import { longDateLabel } from '@/domain/clock';
import {
  dayScore,
  itemsForWeekday,
  pastWeeks,
  planOn,
  weekDates,
  weekdayOf,
  weekScoreUntil,
  type RoutineItem,
} from '@/domain/routine';
import { useClock } from '@/hooks/useClock';
import { useRoutine } from '@/state';
import { Icon } from '@/icons';
import { colors, spacing } from '@/theme';

import { CopyDaySheet } from './CopyDaySheet';
import { GhostWeek } from './GhostWeek';
import { RoutineDay } from './RoutineDay';
import { RoutineImportSheet } from './RoutineImportSheet';
import { RoutineItemSheet } from './RoutineItemSheet';
import { RoutineMenu } from './RoutineMenu';
import { RoutineRhythm } from './RoutineRhythm';
import { WeekWeave } from './WeekWeave';

type Panel = 'item' | 'menu' | 'copy' | 'import';

/**
 * Aba Rotina: a semana fixa vista inteira, e o dia escolhido embaixo dela.
 * Cada data começa sem nada marcado e os dias anteriores viram histórico.
 */
export function RoutineScreen() {
  const { items, plans, log, toggle, hydrated } = useRoutine();
  const { today, time } = useClock();

  const dates = useMemo(() => weekDates(today), [today]);
  const [selected, setSelected] = useState(today);
  useEffect(() => setSelected(today), [today]);

  const [panel, setPanel] = useState<Panel | undefined>(undefined);
  const [editing, setEditing] = useState<RoutineItem | undefined>(undefined);
  const close = () => setPanel(undefined);

  const weekday = weekdayOf(selected);
  const dayItems = useMemo(
    () => itemsForWeekday(planOn(plans, selected), weekday),
    [plans, selected, weekday],
  );
  const week = useMemo(() => weekScoreUntil(plans, log, today), [plans, log, today]);
  const history = useMemo(() => pastWeeks(plans, log, today, 4), [plans, log, today]);

  const openItem = (item?: RoutineItem) => {
    setEditing(item);
    setPanel('item');
  };

  if (!hydrated) return <Screen>{null}</Screen>;

  const [longName = '', dayMonth = ''] = longDateLabel(selected).split(', ');
  const name = longName.replace('-feira', '');
  const score = dayScore(plans, log, selected);
  const empty = items.length === 0 && week.total === 0 && history.length === 0;

  const amount =
    selected > today
      ? `${score.total} ${score.total === 1 ? 'bloco' : 'blocos'}`
      : `${score.done} de ${score.total}`;
  const summary = [selected === today ? 'hoje' : dayMonth, score.total > 0 ? amount : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <Screen glow={0.9} bottomInset={spacing.section}>
        <View style={styles.header}>
          <AppText variant="sectionTitle">Sua semana</AppText>
          {empty ? null : (
            <View style={styles.actions}>
              <IconButton
                name="plus"
                variant="soft"
                onPress={() => openItem()}
                accessibilityLabel="Novo bloco"
              />
              <IconButton
                name="more"
                variant="soft"
                onPress={() => setPanel('menu')}
                accessibilityLabel="Opções da rotina"
              />
            </View>
          )}
        </View>

        {empty ? (
          <>
            <GhostWeek />
            <View style={styles.intro}>
              <HeroTitle>{'Monte uma vez.\nRepita sempre.'}</HeroTitle>
              <AppText color="textMuted" style={styles.introText}>
                Todo dia os blocos voltam desmarcados, e o app guarda o que você cumpriu.
              </AppText>
              <Button label="Criar o primeiro bloco" onPress={() => openItem()} />
              <Button
                label="Importar de arquivo ou texto"
                variant="secondary"
                leading={<Icon name="import" size={18} strokeWidth={1.7} color={colors.text} />}
                onPress={() => setPanel('import')}
                style={styles.import}
              />
            </View>
          </>
        ) : (
          <>
            <WeekWeave
              dates={dates}
              selected={selected}
              today={today}
              time={time}
              plans={plans}
              log={log}
              onSelect={setSelected}
            />
            <View style={styles.dayHeader}>
              <HeroTitle max={40}>{name}</HeroTitle>
              <AppText variant="supporting" color="textMuted">
                {summary}
              </AppText>
            </View>
            <RoutineDay
              items={dayItems}
              date={selected}
              today={today}
              time={time}
              log={log}
              onToggle={(item) => toggle(selected, item.id)}
              onEdit={openItem}
              onAdd={() => openItem()}
            />
            <RoutineRhythm week={week} history={history} />
          </>
        )}
      </Screen>

      <RoutineMenu
        visible={panel === 'menu'}
        copyFrom={selected >= today && dayItems.length > 0 ? name : undefined}
        onCopy={() => setPanel('copy')}
        onImport={() => setPanel('import')}
        onClose={close}
      />
      {/* Bloco novo entra no plano de hoje em diante, nunca num dia que já passou. */}
      <RoutineItemSheet
        visible={panel === 'item'}
        item={editing}
        weekday={selected < today ? weekdayOf(today) : weekday}
        onClose={close}
      />
      <CopyDaySheet visible={panel === 'copy'} from={weekday} onClose={close} />
      <RoutineImportSheet visible={panel === 'import'} onClose={close} />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginBottom: spacing.xl,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  dayHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.xl,
    marginTop: spacing.screen,
    marginBottom: spacing.xxl,
  },
  intro: {
    marginTop: spacing.section,
  },
  introText: {
    marginTop: spacing.xl,
    marginBottom: spacing.section,
  },
  import: {
    marginTop: spacing.lg,
  },
});
