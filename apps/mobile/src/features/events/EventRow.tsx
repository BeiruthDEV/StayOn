import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Chip, IconButton } from '@/components';
import type { CalendarEvent } from '@/domain/event';
import { Icon } from '@/icons';
import { colors, motion, radius, spacing } from '@/theme';

type EventRowProps = {
  event: CalendarEvent;
  onEdit: () => void;
  onRemove: () => void;
};

/** Linha da lista de compromissos: toca para editar, lixeira para remover. */
export function EventRow({ event, onEdit, onRemove }: EventRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityHint="Editar ou mudar a data"
        style={({ pressed }) => [styles.touch, pressed && styles.pressed]}
      >
        <View style={styles.badge}>
          <Icon name={event.icon} size={19} strokeWidth={1.6} color={colors.textMuted} />
        </View>

        <View style={styles.content}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {event.title}
          </AppText>
          <AppText variant="caption" color="textDim" style={styles.meta}>
            {event.meta ? `${event.dateLabel} · ${event.meta}` : event.dateLabel}
          </AppText>
          <Chip label={event.countdown} tone="outline" style={styles.countdown} />
        </View>
      </Pressable>

      <IconButton
        name="trash"
        size={18}
        onPress={onRemove}
        accessibilityLabel={`Remover ${event.title}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  touch: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  meta: {
    marginTop: spacing.xs,
  },
  countdown: {
    marginTop: spacing.lg,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
