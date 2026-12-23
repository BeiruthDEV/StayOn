import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { AppText, Button, HeroTitle, IconButton, Screen } from '@/components';
import { longDateLabel } from '@/domain/clock';
import { buildDayPlan, waitingFor, type PlanEntry, type Waiting } from '@/domain/dayPlan';
import { isDone, itemsForWeekday, planOn, weekdayOf } from '@/domain/routine';
import { iconForTag, toMinutes, type TimeBlock } from '@/domain/timeBlock';
import { clampTime, freeLabel, hourLabel, minutesLabel } from '@/domain/timeRange';
import { useClock } from '@/hooks/useClock';
import { useBlocks, useRoutine, useTasks, useToast } from '@/state';
import { spacing } from '@/theme';

import { BeforeNow } from './BeforeNow';
import { BlockSheet, type BlockDraft } from './BlockSheet';
import { BottomTray, TRAY_HEIGHT } from './BottomTray';
import { EntrySegment } from './EntrySegment';
import { GapSegment } from './GapSegment';

/** Durações oferecidas ao encaixar, em minutos. */
const DURATIONS = [30, 60, 90, 120];

/**
 * Tela Planejar: quanto tempo resta hoje e onde cada coisa cabe.
 *
 * O dia aparece em escala, de agora até a noite, com a agenda e a rotina. Tocar
 * num vazio reserva; tocar em algo sem horário acende os lugares em que cabe.
 */
export function TimelineScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const { blocks, add, edit, remove, restoreBlock } = useBlocks();
  const { tasks } = useTasks();
  const { plans, log, hydrated } = useRoutine();
  const { today, time } = useClock();

  const plan = useMemo(
    () =>
      buildDayPlan({
        blocks,
        routine: itemsForWeekday(planOn(plans, today), weekdayOf(today)),
        isRoutineDone: (id) => isDone(log, today, id),
        time,
        today,
      }),
    [blocks, plans, log, today, time],
  );
  const queue = useMemo(() => waitingFor(plan, tasks), [plan, tasks]);

  const [placingKey, setPlacingKey] = useState<string | undefined>(undefined);
  const [minutes, setMinutes] = useState(60);
  const placing = queue.find((item) => item.key === placingKey);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<TimeBlock | undefined>(undefined);
  const [draft, setDraft] = useState<BlockDraft | undefined>(undefined);

  // No Android, voltar desiste do encaixe em vez de sair da tela.
  useEffect(() => {
    if (placingKey === undefined) return undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setPlacingKey(undefined);
      return true;
    });
    return () => back.remove();
  }, [placingKey]);

  const openSheet = (block?: TimeBlock, nextDraft?: BlockDraft) => {
    setEditing(block);
    setDraft(nextDraft);
    setSheetOpen(true);
  };

  const gaps = plan.segments.flatMap((segment) => (segment.kind === 'gap' ? [segment.gap] : []));
  const openNew = () => {
    const gap = gaps[0];
    openSheet(undefined, {
      start: gap?.start ?? clampTime((Math.floor(toMinutes(time) / 60) + 1) * 60),
      minutes: Math.min(60, gap?.minutes ?? 60),
    });
  };

  const reserve = (start: string, room: number) =>
    placing
      ? openSheet(placing.block, { title: placing.title, tag: placing.tag, start, minutes, taskId: placing.taskId })
      : openSheet(undefined, { start, minutes: Math.min(60, room) });

  const startPlacing = (item: Waiting) => {
    setMinutes(item.minutes);
    setPlacingKey(item.key);
  };

  const place = (item: Waiting, start: string) => {
    const end = clampTime(toMinutes(start) + minutes);
    const { block } = item;
    if (block) {
      edit(block.id, item.title, start, end, item.tag);
      showToast(`Marcado para ${start}`, () => restoreBlock(block));
    } else {
      const created = add(item.title, start, end, item.tag, iconForTag(item.tag), item.taskId);
      showToast(`Marcado para ${start}`, () => remove(created.id));
    }
    setPlacingKey(undefined);
  };

  const openEntry = (entry: PlanEntry) =>
    entry.kind === 'block' ? openSheet(entry.source) : router.navigate('/routine');

  if (!hydrated) return <Screen>{null}</Screen>;

  const [weekday = '', dayMonth = ''] = longDateLabel(today).split(', ');
  const nothing = plan.before.length === 0 && gaps.length === plan.segments.length;
  const firstFit = gaps.find((gap) => gap.minutes >= minutes);
  const durations = [...new Set([...DURATIONS, ...(placing ? [placing.minutes] : [])])].sort(
    (a, b) => a - b,
  );

  return (
    <View style={styles.root}>
      <Screen glow={0.9} bottomInset={placing || queue.length > 0 ? TRAY_HEIGHT + spacing.section : spacing.section}>
        <View style={styles.header}>
          <AppText variant="supporting" color="textMuted">
            {placing ? 'Encaixar' : `${weekday.replace('-feira', '')}, ${dayMonth}`}
          </AppText>
          {placing ? (
            <IconButton
              name="close"
              variant="soft"
              size={18}
              onPress={() => setPlacingKey(undefined)}
              accessibilityLabel="Cancelar encaixe"
            />
          ) : (
            <IconButton name="plus" variant="soft" onPress={openNew} accessibilityLabel="Novo bloco" />
          )}
        </View>

        {placing ? (
          <>
            <HeroTitle max={48} tail="Onde cabe?">
              {placing.title}
            </HeroTitle>
            <AppText variant="caption" color="textDim" style={styles.hint}>
              {firstFit
                ? 'Toque em um horário aceso.'
                : `Não há ${minutesLabel(minutes)} seguidos hoje. Tente menos tempo.`}
            </AppText>
          </>
        ) : (
          <>
            {nothing && plan.free > 0 ? (
              <>
                <HeroTitle max={48}>{'Seu dia\nestá livre.'}</HeroTitle>
                <AppText color="textMuted" style={styles.hint}>
                  Reserve um horário para o que importa.
                </AppText>
              </>
            ) : plan.free > 0 ? (
              <HeroTitle max={48} tail={`até as ${hourLabel(plan.until)}`}>
                {freeLabel(plan.free)}
              </HeroTitle>
            ) : plan.segments.length > 0 ? (
              <HeroTitle max={48} tail={`até as ${hourLabel(plan.until)}`}>
                Dia cheio
              </HeroTitle>
            ) : (
              <HeroTitle max={48}>{'Por hoje\né só.'}</HeroTitle>
            )}
            <BeforeNow entries={plan.before} onPress={openEntry} />
          </>
        )}

        <View style={styles.day}>
          {plan.segments.map((segment, index) =>
            segment.kind === 'entry' ? (
              <EntrySegment
                key={segment.key}
                entry={segment.entry}
                time={time}
                dimmed={placing !== undefined}
                onPress={() => openEntry(segment.entry)}
              />
            ) : (
              <GapSegment
                key={segment.key}
                gap={segment.gap}
                now={index === 0 ? time : undefined}
                fitting={placing ? minutes : undefined}
                first={segment.gap === firstFit}
                onReserve={(start) => reserve(start, segment.gap.minutes)}
                onFit={(start) => placing && place(placing, start)}
              />
            ),
          )}
        </View>

        {nothing && !placing ? (
          <Button label="Reservar um horário" onPress={openNew} style={styles.reserve} />
        ) : null}
      </Screen>

      {placing ? (
        <BottomTray
          label="Quanto tempo?"
          choice
          options={durations.map((option) => ({
            key: String(option),
            label: minutesLabel(option),
            selected: option === minutes,
          }))}
          onPress={(key) => setMinutes(Number(key))}
        />
      ) : queue.length > 0 ? (
        <BottomTray
          label="Ainda sem horário"
          options={queue.map((item) => ({ key: item.key, label: item.title }))}
          onPress={(key) => {
            const item = queue.find((candidate) => candidate.key === key);
            if (item) startPlacing(item);
          }}
        />
      ) : null}

      <BlockSheet
        visible={sheetOpen}
        block={editing}
        draft={draft}
        plan={plan}
        onSaved={() => setPlacingKey(undefined)}
        onFocus={(block) => {
          setSheetOpen(false);
          router.navigate({ pathname: '/focus', params: { blockId: block.id } });
        }}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
  },
  hint: {
    marginTop: spacing.xl,
  },
  day: {
    marginTop: spacing.xxl,
  },
  reserve: {
    marginTop: spacing.screen,
  },
});
