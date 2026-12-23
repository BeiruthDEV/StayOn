import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card } from '@/components';
import { daysBetween } from '@/domain/event';
import { completedToday } from '@/domain/habit';
import { useClock } from '@/hooks/useClock';
import { useEvents, useHabits } from '@/state';
import { motion, spacing } from '@/theme';

/** Hábitos de hoje e a próxima data, já respondidos antes de abrir. */
export function ActivityTiles() {
  const router = useRouter();
  const { habits } = useHabits();
  const { events } = useEvents();
  const { today } = useClock();

  const active = habits.filter((habit) => !habit.paused).length;
  const next = events
    .filter((event) => event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const days = next ? daysBetween(today, next.date) : 0;

  return (
    <View style={styles.row}>
      <Tile
        label="Hábitos"
        value={active === 0 ? 'Nenhum' : `${completedToday(habits)} de ${active}`}
        detail={active === 0 ? 'Criar um hábito' : 'feitos hoje'}
        onPress={() => router.navigate('/habits')}
      />
      <Tile
        label="Próxima data"
        value={!next ? 'Nenhuma' : days === 0 ? 'Hoje' : days === 1 ? 'Amanhã' : `${days} dias`}
        detail={next ? next.title : 'Marcar uma data'}
        onPress={() => router.navigate('/dates')}
      />
    </View>
  );
}

type TileProps = { label: string; value: string; detail: string; onPress: () => void };

function Tile({ label, value, detail, onPress }: TileProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}, ${detail}`}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <Card style={styles.card}>
        <AppText variant="caption" color="textDim">
          {label}
        </AppText>
        <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
          {value}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {detail}
        </AppText>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.screen,
  },
  tile: {
    flex: 1,
    minWidth: 0,
  },
  card: {
    gap: spacing.sm,
  },
  value: {
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -1,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
