import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Chip, IconButton } from '@/components';
import { scheduleLabel, type TimeBlock } from '@/domain/timeBlock';
import { Icon } from '@/icons';
import { colors, motion, radius, spacing } from '@/theme';

type TimelineBlockProps = {
  block: TimeBlock;
  /** O próximo bloco a cumprir ganha a barra âmbar. */
  next?: boolean;
  onPress: (block: TimeBlock) => void;
  /** Abre a edição, pelo lápis ou pelo toque longo. */
  onEdit: (block: TimeBlock) => void;
};

/** Cartão de um bloco da agenda, com a barra de status à esquerda. */
export function TimelineBlock({ block, next = false, onPress, onEdit }: TimelineBlockProps) {
  const missed = block.status === 'missed';
  const done = block.status === 'done';

  return (
    <View style={styles.row}>
      <AppText variant="caption" color="textDim" style={styles.time}>
        {block.start}
      </AppText>

      <View style={[styles.card, missed && styles.cardMissed, done && styles.cardDone]}>
        <View
          style={[
            styles.bar,
            next && styles.barNext,
            missed && styles.barMissed,
            done && styles.barDone,
          ]}
        />
        <Pressable
          onPress={() => onPress(block)}
          onLongPress={() => onEdit(block)}
          accessibilityRole="button"
          accessibilityHint={block.status === 'upcoming' ? 'Prepara o foco neste bloco' : undefined}
          style={({ pressed }) => [styles.content, pressed && styles.pressed]}
        >
          <View style={styles.titleRow}>
            <Icon
              name={block.icon}
              size={17}
              strokeWidth={1.6}
              color={missed ? colors.danger : colors.textDim}
            />
            <AppText
              variant="bodyStrong"
              color={done ? 'textMuted' : 'text'}
              numberOfLines={1}
              style={[styles.title, missed && styles.missedTitle]}
            >
              {block.title}
            </AppText>
          </View>

          <AppText variant="caption" color={missed ? 'danger' : 'textDim'} style={styles.schedule}>
            {missed ? `${block.start} – ${block.end} · Perdido` : scheduleLabel(block)}
          </AppText>

          <Chip label={block.tag} tone={missed ? 'danger' : 'neutral'} style={styles.tag} />
        </Pressable>
        <IconButton
          name="edit"
          size={17}
          onPress={() => onEdit(block)}
          accessibilityLabel={`Editar ${block.title}`}
          style={styles.edit}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xl,
    marginBottom: spacing.xxl,
  },
  time: {
    width: 42,
    paddingTop: spacing.xl,
  },
  card: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  cardMissed: {
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerSurface,
  },
  cardDone: {
    backgroundColor: colors.background,
  },
  bar: {
    width: 3,
    backgroundColor: colors.fillLight,
  },
  barNext: {
    backgroundColor: colors.accent,
  },
  barMissed: {
    backgroundColor: colors.dangerFill,
  },
  barDone: {
    backgroundColor: colors.borderStrong,
  },
  content: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.xl,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  title: {
    flexShrink: 1,
  },
  edit: {
    alignSelf: 'flex-start',
    padding: spacing.xl,
  },
  missedTitle: {
    textDecorationLine: 'line-through',
  },
  schedule: {
    marginTop: spacing.xs,
  },
  tag: {
    marginTop: spacing.lg,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
