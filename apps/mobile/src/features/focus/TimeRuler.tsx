import { useEffect, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components';
import { MAX_MINUTES } from '@/domain/focusSession';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors, radius, spacing } from '@/theme';

/** Um minuto em px. */
const MINUTE = 7.2;
/** A régua para de cinco em cinco; o minuto exato se digita no número. */
const STEP = 5;
const FIRST = STEP;
const TICKS = 26;
const LENGTH = (MAX_MINUTES - FIRST) * MINUTE;

const snap = (minutes: number) =>
  Math.max(FIRST, Math.min(MAX_MINUTES, Math.round(minutes / STEP) * STEP));

const ticks = (every: number, height: number, skip?: number) => {
  let path = '';
  for (let minute = FIRST; minute <= MAX_MINUTES; minute += every) {
    if (skip !== undefined && minute % skip === 0) continue;
    path += `M${((minute - FIRST) * MINUTE + 1).toFixed(1)} 0v${height}`;
  }
  return path;
};
const MINOR = ticks(1, 14, STEP);
const MAJOR = ticks(STEP, TICKS);
const LABELS = Array.from({ length: MAX_MINUTES / 15 }, (_, index) => (index + 1) * 15);

/**
 * Movimento da régua, fora do React: o gesto atravessa várias renderizações e
 * não pode recomeçar no meio.
 */
function createDial(initial: number) {
  const position = new Animated.Value(initial);
  const dial = {
    position,
    width: 0,
    value: initial,
    moving: false,
    reducedMotion: false,
    onChange: (_minutes: number) => {},
    goTo,
    /** Valor que chegou de fora, como o tempo de um bloco escolhido. */
    follow: (minutes: number) => {
      if (dial.moving || minutes === dial.value) return;
      dial.value = minutes;
      goTo(minutes);
    },
  };
  let grabbed = initial;
  let current = initial;

  position.addListener(({ value }) => {
    current = value;
    if (dial.moving) emit(snap(value));
  });

  function emit(minutes: number) {
    if (minutes === dial.value) return;
    dial.value = minutes;
    dial.onChange(minutes);
  }

  function goTo(minutes: number, velocity = 0) {
    if (dial.reducedMotion) {
      position.setValue(minutes);
      dial.moving = false;
      return;
    }
    Animated.spring(position, {
      toValue: minutes,
      velocity,
      stiffness: 180,
      damping: 27,
      mass: 1,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) dial.moving = false;
    });
  }

  const settle = (velocity: number) => {
    // O impulso leva a régua adiante, como numa rolagem.
    const target = snap(current + velocity * 99);
    goTo(target, velocity * 1000);
    emit(target);
  };

  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > Math.abs(dy),
    // A rolagem da tela só toma o gesto quando ele não é da régua.
    onPanResponderTerminationRequest: (_, { dx, dy }) => Math.abs(dy) > Math.abs(dx),
    onPanResponderGrant: () => {
      dial.moving = true;
      position.stopAnimation();
      grabbed = current;
    },
    onPanResponderMove: (_, { dx }) => {
      const free = grabbed - dx / MINUTE;
      const inside = Math.max(FIRST, Math.min(MAX_MINUTES, free));
      const over = free - inside;
      // Passou da ponta: resiste cada vez mais.
      position.setValue(inside + (over * 8) / (8 + Math.abs(over)));
    },
    onPanResponderRelease: ({ nativeEvent }, { dx, vx }) => {
      if (Math.abs(dx) >= 4) return settle(-vx / MINUTE);
      // Toque parado: a régua vai até o ponto tocado.
      const target = snap(current + (nativeEvent.locationX - dial.width / 2) / MINUTE);
      goTo(target);
      emit(target);
    },
    onPanResponderTerminate: () => settle(0),
  });

  return Object.assign(dial, { handlers: pan.panHandlers });
}

type TimeRulerProps = {
  minutes: number;
  onChange: (minutes: number) => void;
};

/** Régua de tempo: arrastar para os lados, ou tocar num ponto, muda os minutos. */
export function TimeRuler({ minutes, onChange }: TimeRulerProps) {
  const [dial] = useState(() => createDial(minutes));
  const [width, setWidth] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    Object.assign(dial, { onChange, width, reducedMotion });
  }, [dial, onChange, width, reducedMotion]);

  useEffect(() => dial.follow(minutes), [dial, minutes]);

  const move = (steps: number) => onChange(snap(minutes + steps * STEP));

  return (
    <View
      {...dial.handlers}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Duração da sessão"
      aria-valuemin={FIRST}
      aria-valuemax={MAX_MINUTES}
      aria-valuenow={minutes}
      aria-valuetext={`${minutes} minutos`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        move(nativeEvent.actionName === 'increment' ? 1 : -1)
      }
      {...keyboard(move)}
      style={styles.root}
    >
      <Animated.View
        style={[
          styles.track,
          {
            left: width / 2 - 1,
            opacity: width === 0 ? 0 : 1,
            transform: [
              { translateX: Animated.multiply(Animated.subtract(dial.position, FIRST), -MINUTE) },
            ],
          },
        ]}
      >
        <Svg width={LENGTH + 2} height={TICKS}>
          <Path d={MINOR} stroke={colors.borderStrong} strokeWidth={1.5} />
          <Path d={MAJOR} stroke={colors.textMuted} strokeWidth={1.5} />
        </Svg>
        {LABELS.map((label) => (
          <View key={label} style={[styles.label, { left: (label - FIRST) * MINUTE + 1 - 20 }]}>
            <AppText variant="caption" color="textDim">
              {label}
            </AppText>
          </View>
        ))}
      </Animated.View>
      <View style={styles.needle} />
    </View>
  );
}

/** No navegador, as setas do teclado também movem a régua. */
const keyboard = (move: (steps: number) => void): object => ({
  focusable: true,
  onKeyDown: (event: { key?: string; preventDefault?: () => void }) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key ?? ''];
    if (step === undefined) return;
    event.preventDefault?.();
    move(step);
  },
});

const styles = StyleSheet.create({
  root: {
    height: 78,
    // Vai de borda a borda da tela.
    marginHorizontal: -spacing.screen,
    overflow: 'hidden',
    userSelect: 'none',
    cursor: 'pointer',
  },
  track: {
    position: 'absolute',
    top: 14,
    width: LENGTH + 2,
    pointerEvents: 'none',
  },
  label: {
    position: 'absolute',
    top: TICKS + 10,
    width: 40,
    alignItems: 'center',
  },
  needle: {
    position: 'absolute',
    top: 6,
    left: '50%',
    width: 3,
    height: 42,
    marginLeft: -1.5,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    boxShadow: `0 0 16px 2px ${colors.accent}99`,
    pointerEvents: 'none',
  },
});
