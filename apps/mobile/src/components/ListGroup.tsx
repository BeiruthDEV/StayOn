import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { DividedRows } from './DividedRows';
import { SectionHeader } from './SectionHeader';

type ListGroupProps = {
  title: string;
  children: React.ReactNode;
};

/** Assunto com título e um cartão só dele, com linhas separadas por fio. */
export function ListGroup({ title, children }: ListGroupProps) {
  return (
    <View style={styles.root}>
      <SectionHeader title={title} style={styles.header} />
      <View style={styles.card}>
        <DividedRows>{children}</DividedRows>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    marginTop: spacing.section,
  },
  header: {
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.xs,
  },
  card: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.xs,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
});
