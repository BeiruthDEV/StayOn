import { Pressable, StyleSheet } from 'react-native';

import { AppText, Button } from '@/components';
import type { DayItem } from '@/domain/dayFlow';
import { motion, spacing } from '@/theme';

type NextItemsProps = {
  items: readonly DayItem[];
  /** Traz o item para o lugar do "agora". */
  onPick: (item: DayItem) => void;
  onSeeAll: () => void;
};

/** O que vem depois, sumindo aos poucos. Tocar em uma linha a faz primeiro. */
export function NextItems({ items, onPick, onSeeAll }: NextItemsProps) {
  const hidden = items.length - FADE.length;

  return (
    <>
      {items.slice(0, FADE.length).map((item, index) => (
        <Pressable
          key={item.key}
          onPress={() => onPick(item)}
          accessibilityRole="button"
          accessibilityHint="Traz para fazer agora"
          style={({ pressed }) => [
            styles.row,
            { opacity: FADE[index] },
            pressed && { opacity: motion.pressedOpacity },
          ]}
        >
          <AppText variant="queue" numberOfLines={1} style={styles.title}>
            {item.title}
          </AppText>
          {item.time === undefined ? null : <AppText>{item.time}</AppText>}
        </Pressable>
      ))}
      {hidden > 0 ? (
        <Button label={`e mais ${hidden}`} variant="ghost" onPress={onSeeAll} style={styles.more} />
      ) : null}
    </>
  );
}

/** Some com a distância, mas a última linha ainda se lê sob o sol. */
const FADE = [0.78, 0.67, 0.58, 0.52] as const;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.xxl,
    paddingVertical: spacing.md,
  },
  title: {
    flexShrink: 1,
  },
  more: {
    marginTop: spacing.md,
  },
});
