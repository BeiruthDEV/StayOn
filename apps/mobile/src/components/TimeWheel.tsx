import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { useReducedMotion } from '@/hooks/useReducedMotion';
import { colors, radius, spacing } from '@/theme';

import { AppText } from './AppText';

const ROW = 46;
const pad = (value: number) => String(value).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, hour) => pad(hour));
const MINUTES = Array.from({ length: 12 }, (_, step) => pad(step * 5));

// No navegador o encaixe na linha é do CSS; no celular, do snapToInterval.
const SNAP = { scrollSnapType: 'y mandatory' } as ViewStyle;
const SNAP_ROW = { scrollSnapAlign: 'center' } as ViewStyle;

type TimeWheelProps = {
  /** O que está sendo escolhido, ex.: "Início". */
  label: string;
  /** HH:MM */
  value: string;
  onChange: (time: string) => void;
};

/** Hora e minutos em duas rodas. Nada é digitado, então não há formato errado. */
export function TimeWheel({ label, value, onChange }: TimeWheelProps) {
  const [hour = '00', minute = '00'] = value.split(':');
  // Um horário importado, como 07:52, entra na lista para não ser arredondado.
  const [minutes] = useState(() => Array.from(new Set([...MINUTES, minute])).sort());

  return (
    <View style={styles.wheels}>
      <View style={styles.band} />
      <Wheel
        label={`${label}: hora`}
        options={HOURS}
        value={hour}
        onChange={(next) => onChange(`${next}:${minute}`)}
      />
      <AppText variant="title" color="textDim">
        :
      </AppText>
      <Wheel
        label={`${label}: minutos`}
        options={minutes}
        value={minute}
        onChange={(next) => onChange(`${hour}:${next}`)}
      />
    </View>
  );
}

type WheelProps = {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
};

function Wheel({ label, options, value, onChange }: WheelProps) {
  const scroll = useRef<ScrollView>(null);
  const reducedMotion = useReducedMotion();
  const [initial] = useState(() => options.indexOf(value) * ROW);

  useEffect(() => {
    scroll.current?.scrollTo({ y: initial, animated: false });
  }, [initial]);

  return (
    <ScrollView
      ref={scroll}
      role="radiogroup"
      aria-label={label}
      style={[styles.wheel, SNAP]}
      contentContainerStyle={styles.options}
      contentOffset={{ x: 0, y: initial }}
      showsVerticalScrollIndicator={false}
      snapToInterval={ROW}
      decelerationRate="fast"
      nestedScrollEnabled
      scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => {
        const index = Math.round(nativeEvent.contentOffset.y / ROW);
        const next = options[Math.max(0, Math.min(options.length - 1, index))];
        if (next !== undefined && next !== value) onChange(next);
      }}
    >
      {options.map((option, index) => (
        <Pressable
          key={option}
          onPress={() => scroll.current?.scrollTo({ y: index * ROW, animated: !reducedMotion })}
          accessibilityRole="radio"
          aria-checked={option === value}
          style={[styles.option, SNAP_ROW]}
        >
          <AppText variant="title" color={option === value ? 'text' : 'textFaint'}>
            {option}
          </AppText>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wheels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    height: ROW * 3,
  },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ROW,
    height: ROW,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    pointerEvents: 'none',
  },
  wheel: {
    flexGrow: 0,
    width: 84,
    height: ROW * 3,
  },
  options: {
    // Deixa a primeira e a última opção chegarem ao meio.
    paddingVertical: ROW,
  },
  option: {
    height: ROW,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
