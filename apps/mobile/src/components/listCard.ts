import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@/theme';

/**
 * Faz as linhas de uma FlatList formarem um cartão só. A lista monta apenas o
 * que está na tela, então não dá para envolver todas em um `Card`.
 */
export function listCardRow(index: number, count: number) {
  return [styles.row, index === 0 && styles.first, index === count - 1 && styles.last];
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 22,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  first: {
    paddingTop: spacing.screen,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  last: {
    paddingBottom: spacing.screen,
    borderBottomWidth: 0,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
});
