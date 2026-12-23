import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components';
import { longDateLabel } from '@/domain/clock';
import {
  isDone,
  itemsForWeekday,
  planOn,
  weekdayOf,
  type RoutineLog,
  type RoutinePlans,
} from '@/domain/routine';
import { hourRange, pieceBox, pieceState } from '@/domain/weekWeave';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors, spacing } from '@/theme';

import { WeekPiece } from './WeekPiece';

type WeekWeaveProps = {
  dates: readonly string[];
  selected: string;
  today: string;
  /** Hora atual, HH:MM. */
  time: string;
  plans: RoutinePlans;
  log: RoutineLog;
  onSelect: (date: string) => void;
};

/**
 * A semana desenhada: cada coluna é um dia e cada peça, um bloco no horário e
 * no tamanho dele. Tocar ou deslizar o dedo pelas colunas escolhe o dia.
 */
export function WeekWeave({ dates, selected, today, time, plans, log, onSelect }: WeekWeaveProps) {
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const height = Math.max(140, Math.min(236, screenHeight * 0.3));
  const [width, setWidth] = useState(0);
  const column = width / dates.length;

  const days = useMemo(
    () => dates.map((date) => ({ date, items: itemsForWeekday(planOn(plans, date), weekdayOf(date)) })),
    [dates, plans],
  );
  const range = useMemo(() => hourRange(days.flatMap((day) => day.items)), [days]);

  const reducedMotion = useReducedMotion();
  const target = dates.indexOf(selected) * column;
  const [x] = useState(() => new Animated.Value(0));
  const placed = useRef(0);

  useEffect(() => {
    // Na primeira medida e ao girar a tela, só reposiciona.
    if (reducedMotion || placed.current !== width) {
      placed.current = width;
      x.setValue(target);
      return;
    }
    Animated.spring(x, {
      toValue: target,
      stiffness: 320,
      damping: 34,
      mass: 1,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [target, width, reducedMotion, x]);

  const scrub = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, { moveX }) => {
      // A semana fica centrada na tela, então a borda dela sai da largura.
      const index = Math.floor((moveX - (screenWidth - width) / 2) / column);
      const date = dates[Math.max(0, Math.min(dates.length - 1, index))];
      if (date !== undefined && date !== selected) onSelect(date);
    },
  });

  return (
    <View
      style={styles.root}
      role="tablist"
      aria-label="Dias da semana"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      {...scrub.panHandlers}
    >
      {width > 0 ? (
        <Animated.View
          style={[styles.lens, { width: column - LENS_GAP, transform: [{ translateX: x }] }]}
        />
      ) : null}

      {days.map(({ date, items }) => {
        const active = date === selected;
        const done = items.filter((item) => isDone(log, date, item.id)).length;
        const color = date === today ? 'accent' : active ? 'text' : 'textMuted';
        const name = longDateLabel(date);

        return (
          <Pressable
            key={date}
            onPress={() => onSelect(date)}
            accessibilityRole="tab"
            aria-selected={active}
            accessibilityLabel={`${name}${date === today ? ', hoje' : ''}, ${done} de ${items.length}`}
            style={styles.day}
          >
            <AppText variant="captionMedium" color={color}>
              {name.charAt(0)}
            </AppText>
            <AppText variant="dayNumber" color={color}>
              {String(Number(date.slice(8)))}
            </AppText>
            <View style={[styles.track, { height }]}>
              {items.map((item) => (
                <WeekPiece
                  key={item.id}
                  state={pieceState(item, isDone(log, date, item.id), date, today, time)}
                  {...pieceBox(item, range, height)}
                />
              ))}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const LENS_GAP = 5;

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    marginHorizontal: -spacing.xs,
    // Deslizar com o mouse não pode virar seleção de texto.
    userSelect: 'none',
  },
  lens: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: LENS_GAP / 2,
    borderRadius: 20,
    backgroundColor: colors.surfaceRaised,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  track: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
    marginHorizontal: '22%',
    pointerEvents: 'none',
  },
});
