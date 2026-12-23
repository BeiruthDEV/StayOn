import { Pressable, StyleSheet, View } from 'react-native';

import { AmberGlass, AppText } from '@/components';
import type { PlanEntry } from '@/domain/dayPlan';
import { toMinutes } from '@/domain/timeBlock';
import { minutesLabel } from '@/domain/timeRange';
import { colors, motion, spacing } from '@/theme';

import { segmentHeight } from './scale';
import { SegmentRow } from './SegmentRow';

type EntrySegmentProps = {
  entry: PlanEntry;
  /** Hora atual, HH:MM. */
  time: string;
  /** Recuado enquanto a pessoa escolhe onde encaixar outra coisa. */
  dimmed: boolean;
  onPress: () => void;
};

/** Compromisso no tamanho do tempo que ocupa. O de agora se enche com as horas. */
export function EntrySegment({ entry, time, dimmed, onPress }: EntrySegmentProps) {
  const total = toMinutes(entry.end) - toMinutes(entry.start);
  const height = segmentHeight(total);
  const now = entry.state === 'now' && !dimmed;
  const passed = now ? (toMinutes(time) - toMinutes(entry.start)) / total : 0;

  const detail = now
    ? `${total * (1 - passed) >= 60 || total * (1 - passed) <= 1 ? 'falta' : 'faltam'} ${minutesLabel(Math.round(total * (1 - passed)))}`
    : [minutesLabel(total), entry.kind === 'routine' ? 'rotina' : ''].filter(Boolean).join(' · ');

  return (
    <SegmentRow
      time={now ? time : entry.start}
      now={now}
      offset={now ? Math.max(0, Math.min(height - 18, passed * height - 8)) : 4}
    >
      <Pressable
        onPress={onPress}
        disabled={dimmed}
        accessibilityRole="button"
        accessibilityLabel={`${entry.title}, ${entry.start} a ${entry.end}, ${detail}`}
        style={({ pressed }) => [
          styles.card,
          { minHeight: height },
          now ? styles.now : styles.later,
          dimmed && styles.dimmed,
          pressed && styles.pressed,
        ]}
      >
        {now ? (
          <>
            <AmberGlass radius={RADIUS} />
            <View style={styles.clip}>
              <View style={[styles.passed, { height: `${passed * 100}%` }]} />
            </View>
          </>
        ) : null}
        <AppText variant={now ? 'sectionTitle' : 'body'} numberOfLines={2} style={styles.title}>
          {entry.title}
        </AppText>
        <AppText variant="caption" color={now ? 'text' : 'textMuted'}>
          {detail}
        </AppText>
      </Pressable>
    </SegmentRow>
  );
}

const RADIUS = 18;

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: RADIUS,
  },
  later: {
    backgroundColor: colors.surfaceRaised,
  },
  now: {
    // O texto fica no pé, longe da linha que desce com as horas.
    alignItems: 'flex-end',
    paddingBottom: spacing.xl,
  },
  title: {
    flex: 1,
  },
  clip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: RADIUS,
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: -1,
  },
  passed: {
    borderBottomWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: `${colors.accent}2E`,
  },
  dimmed: {
    opacity: 0.4,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
