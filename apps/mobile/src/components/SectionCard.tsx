import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Card } from './Card';
import { DividedRows } from './DividedRows';
import { SectionHeader } from './SectionHeader';

type SectionCardProps = {
  title?: string;
  /** Ação do assunto, à direita do título. */
  action?: React.ReactNode;
  /** Separa os filhos com um fio, para listas. */
  rows?: boolean;
  children: React.ReactNode;
};

/** Um assunto, um cartão: título, ação e conteúdo no mesmo lugar. */
export function SectionCard({ title, action, rows = false, children }: SectionCardProps) {
  return (
    <Card style={styles.card}>
      {title === undefined ? null : (
        <SectionHeader title={title} action={action} style={rows ? styles.rowsHeader : styles.header} />
      )}
      {rows ? (
        <View style={[styles.rows, title === undefined && styles.rowsAlone]}>
          <DividedRows>{children}</DividedRows>
        </View>
      ) : (
        children
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.screen,
  },
  header: {
    gap: spacing.xl,
    marginBottom: spacing.xxl,
  },
  // A primeira linha já traz o próprio respiro.
  rowsHeader: {
    gap: spacing.xl,
    marginBottom: spacing.xs,
  },
  rows: {
    marginBottom: -spacing.lg,
  },
  // Sem título, o respiro das linhas sobra também em cima.
  rowsAlone: {
    marginTop: -spacing.lg,
  },
});
