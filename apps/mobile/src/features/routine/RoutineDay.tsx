import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Checkbox, SectionCard } from '@/components';
import { isDone, type RoutineItem, type RoutineLog } from '@/domain/routine';
import { pieceState } from '@/domain/weekWeave';
import { motion, spacing } from '@/theme';

type RoutineDayProps = {
  items: readonly RoutineItem[];
  date: string;
  today: string;
  /** Hora atual, HH:MM. */
  time: string;
  log: RoutineLog;
  onToggle: (item: RoutineItem) => void;
  onEdit: (item: RoutineItem) => void;
  onAdd: () => void;
};

/**
 * Blocos do dia escolhido. O círculo marca e o nome abre a edição; em dia que
 * passou não se edita, e em dia que não chegou não há o que marcar.
 */
export function RoutineDay({ items, date, today, time, log, onToggle, onEdit, onAdd }: RoutineDayProps) {
  if (items.length === 0) {
    return (
      <SectionCard>
        <AppText variant="supporting" color="textMuted">
          Nenhum bloco neste dia.
        </AppText>
        {date >= today ? (
          <Button label="Adicionar bloco" variant="secondary" onPress={onAdd} style={styles.add} />
        ) : null}
      </SectionCard>
    );
  }

  return (
    <SectionCard rows>
      {items.map((item) => {
        const state = pieceState(item, isDone(log, date, item.id), date, today, time);
        const done = state === 'done';

        return (
          <View key={item.id} style={styles.row}>
            <Pressable
              onPress={() => onEdit(item)}
              disabled={date < today}
              accessibilityRole={date < today ? 'text' : 'button'}
              accessibilityHint={date < today ? undefined : 'Abre para editar'}
              style={({ pressed }) => [styles.body, pressed && styles.pressed]}
            >
              <AppText variant="overline" color="textDim" style={styles.time}>
                {item.start}
              </AppText>
              <View style={styles.name}>
                <AppText color={done ? 'textDim' : 'text'}>{item.title}</AppText>
                {state === 'now' ? (
                  <AppText variant="captionMedium" color="accent">
                    agora
                  </AppText>
                ) : null}
              </View>
            </Pressable>

            {date <= today ? (
              <Pressable
                onPress={() => onToggle(item)}
                accessibilityRole="checkbox"
                aria-checked={done}
                accessibilityLabel={`${item.start} a ${item.end}, ${item.title}`}
                style={({ pressed }) => [styles.check, pressed && styles.pressed]}
              >
                <Checkbox checked={done} size={26} highlighted={state === 'now'} />
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  body: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    minHeight: 56,
    paddingVertical: spacing.xl,
  },
  time: {
    minWidth: 40,
  },
  name: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: spacing.md,
  },
  // Vai até a borda do cartão: um alvo grande, fácil de acertar com o polegar.
  check: {
    width: 72,
    marginRight: -22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    marginTop: spacing.xxl,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
