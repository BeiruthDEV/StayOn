import { useRouter } from 'expo-router';
import { Fragment, useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, EmptyState, IconButton, Screen, ScreenHeader, SegmentedControl } from '@/components';
import { useClock } from '@/hooks/useClock';
import { longDateLabel, shiftDate, weekRange } from '@/domain/clock';
import {
  canReschedule,
  durationOf,
  findMissed,
  nextBlock,
  suggestNewStart,
  toMinutes,
  withEffectiveStatus,
  type TimeBlock,
} from '@/domain/timeBlock';
import { useBlocks, useToast } from '@/state';
import { spacing } from '@/theme';

import { BlockSheet } from './BlockSheet';
import { NowMarker } from './NowMarker';
import { ReplanAlert } from './ReplanAlert';
import { TimelineBlock } from './TimelineBlock';

const RANGES = ['Dia', 'Semana'] as const;

/** Tela Planejar: agenda do dia em linha do tempo, com criação e replanejamento. */
export function TimelineScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const { blocks: stored, history, reschedule, restoreBlock } = useBlocks();
  const [range, setRange] = useState<(typeof RANGES)[number]>('Dia');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<TimeBlock | undefined>(undefined);

  const { today, time: now } = useClock();
  const nowMinutes = toMinutes(now);

  // A situação é recalculada contra o relógio: um bloco cujo horário passou
  // aparece como perdido mesmo que tenha sido salvo como futuro.
  const blocks = useMemo(() => withEffectiveStatus(stored, now), [stored, now]);
  const missed = useMemo(() => findMissed(blocks), [blocks]);
  const next = nextBlock(stored, now, today);
  const suggestedTime = useMemo(() => suggestNewStart(now), [now]);
  const start = toMinutes(suggestedTime);
  const canMove = missed && start > nowMinutes && canReschedule(missed, suggestedTime) &&
    !blocks.some((other) => other.id !== missed.id && start < toMinutes(other.end)
      && start + durationOf(missed) > toMinutes(other.start));

  const openNew = () => {
    setRange('Dia');
    setEditing(undefined);
    setSheetOpen(true);
  };

  const openEdit = useCallback((block: TimeBlock) => {
    setEditing(block);
    setSheetOpen(true);
  }, []);

  const handleReplan = useCallback(() => {
    if (!missed) return;
    const original = stored.find((block) => block.id === missed.id);
    reschedule(missed.id, suggestedTime);
    showToast(`Bloco movido para ${suggestedTime}`, () => {
      if (original) restoreBlock(original);
    });
  }, [missed, stored, reschedule, restoreBlock, showToast, suggestedTime]);

  const handleBlockPress = useCallback(
    (block: TimeBlock) => {
      if (block.status === 'upcoming') {
        router.navigate({ pathname: '/focus', params: { blockId: block.id } });
        return;
      }
      openEdit(block);
    },
    [router, openEdit],
  );

  return (
    <Screen bottomInset={spacing.section}>
      <ScreenHeader
        title={range === 'Dia' ? 'Agenda de hoje' : 'Agenda da semana'}
        subtitle={longDateLabel(today)}
        action={
          <IconButton
            name="calendar"
            onPress={() => router.navigate('/dates')}
            accessibilityLabel="Datas importantes"
            size={22}
          />
        }
      />

      <View style={styles.controls}>
        <SegmentedControl options={RANGES} value={range} onChange={setRange} />
        <IconButton
          name="plus"
          variant="raised"
          size={20}
          onPress={openNew}
          accessibilityLabel={range === 'Dia' ? 'Novo bloco' : 'Criar bloco para hoje'}
          style={styles.add}
        />
      </View>

      {range === 'Semana' ? (
        Array.from({ length: 7 }, (_, index) => {
          const day = shiftDate(weekRange(today).from, index);
          const items = history.filter((block) => block.date === day);
          return (
            <View key={day} style={styles.day}>
              <AppText variant="bodyStrong">{longDateLabel(day)}</AppText>
              {items.length === 0 && <AppText color="textDim">Sem blocos</AppText>}
              {items.map((block) => (
                <AppText key={block.id} color="textMuted">
                  {block.start} – {block.end} · {block.title}{block.status === 'done' ? ' ✓' : ''}
                </AppText>
              ))}
            </View>
          );
        })
      ) : null}

      {range === 'Dia' ? (
        <>
          {missed && canMove ? (
            <ReplanAlert
              block={missed}
              suggestedTime={suggestedTime}
              onReplan={handleReplan}
            />
          ) : null}

          {blocks.length === 0 ? (
            <EmptyState
              icon="planner"
              title="Agenda vazia"
              description="Toque em + para reservar o primeiro bloco de tempo do dia."
            />
          ) : null}

          {blocks.map((block, index) => {
            const previous = blocks[index - 1];
            const showMarker =
              toMinutes(block.start) > nowMinutes &&
              (previous === undefined || toMinutes(previous.start) <= nowMinutes);

            return (
              <Fragment key={block.id}>
                {showMarker ? <NowMarker time={now} /> : null}
                <TimelineBlock
                  block={block}
                  next={block.id === next?.id}
                  onPress={handleBlockPress}
                  onEdit={openEdit}
                />
              </Fragment>
            );
          })}
        </>
      ) : null}

      <BlockSheet visible={sheetOpen} block={editing} onClose={() => setSheetOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  day: { marginBottom: spacing.xxl, gap: spacing.sm },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxl,
    marginBottom: spacing.section,
  },
  add: {
    marginLeft: 'auto',
    width: 44,
    height: 44,
  },
});
