import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components';
import type { Gap } from '@/domain/dayPlan';
import { toMinutes } from '@/domain/timeBlock';
import { clampTime, freeLabel } from '@/domain/timeRange';
import { Icon } from '@/icons';
import { colors, motion, spacing } from '@/theme';

import { segmentHeight } from './scale';
import { SegmentRow } from './SegmentRow';

type GapSegmentProps = {
  gap: Gap;
  /** Hora de agora, quando o vazio já começou. */
  now?: string | undefined;
  /** Duração do que está sendo encaixado, em minutos. */
  fitting?: number | undefined;
  /** É o primeiro lugar em que cabe. */
  first: boolean;
  /** Reserva este vazio, a partir de `start`. */
  onReserve: (start: string) => void;
  /** Encaixa no horário aceso. */
  onFit: (start: string) => void;
};

/** Tempo livre: tocar reserva. Durante um encaixe, acende o horário em que cabe. */
export function GapSegment({ gap, now, fitting, first, onReserve, onFit }: GapSegmentProps) {
  const height = segmentHeight(gap.minutes);
  const row = { time: now ?? gap.start, now: now !== undefined && fitting === undefined };

  if (fitting === undefined || fitting > gap.minutes) {
    const idle = fitting !== undefined;
    return (
      <SegmentRow {...row}>
        <Pressable
          onPress={() => onReserve(gap.start)}
          disabled={idle}
          accessibilityRole="button"
          accessibilityLabel={`${freeLabel(gap.minutes)}, ${gap.start} a ${gap.end}. Reservar`}
          style={({ pressed }) => [
            styles.gap,
            { minHeight: height },
            idle && styles.idle,
            pressed && styles.pressed,
          ]}
        >
          <AppText color="textMuted">{freeLabel(gap.minutes)}</AppText>
          {idle ? null : <Icon name="plus" size={17} strokeWidth={1.7} color={colors.textDim} />}
        </Pressable>
      </SegmentRow>
    );
  }

  const end = clampTime(toMinutes(gap.start) + fitting);
  const rest = gap.minutes - fitting;

  return (
    <SegmentRow time={gap.start}>
      <View style={styles.fits}>
        <Pressable
          onPress={() => onFit(gap.start)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.gap,
            styles.lit,
            { minHeight: segmentHeight(fitting) },
            pressed && styles.pressed,
          ]}
        >
          <AppText>
            {gap.start} às {end}
          </AppText>
          {first ? (
            <AppText variant="caption" color="accent">
              mais cedo
            </AppText>
          ) : null}
        </Pressable>
        {rest >= 30 ? (
          <Pressable
            onPress={() => onReserve(end)}
            accessibilityRole="button"
            accessibilityLabel={`Escolher outro horário, a partir das ${end}`}
            style={({ pressed }) => [
              styles.gap,
              { minHeight: segmentHeight(rest) },
              pressed && styles.pressed,
            ]}
          >
            <AppText variant="supporting" color="textDim">
              Escolher outro horário
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </SegmentRow>
  );
}

const styles = StyleSheet.create({
  gap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  idle: {
    opacity: 0.4,
  },
  fits: {
    gap: spacing.xs,
  },
  lit: {
    borderColor: `${colors.accent}BF`,
    backgroundColor: `${colors.accent}21`,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
