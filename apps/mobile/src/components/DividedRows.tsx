import { Children, Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

/** Linhas separadas por fio. As ausentes (`false`) não deixam fio sobrando. */
export function DividedRows({ children }: { children: React.ReactNode }) {
  return Children.toArray(children).map((row, index) => (
    <Fragment key={index}>
      {index > 0 ? <View style={styles.divider} /> : null}
      {row}
    </Fragment>
  ));
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
    backgroundColor: colors.hairline,
  },
});
