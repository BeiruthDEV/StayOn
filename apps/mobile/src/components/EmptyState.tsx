import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/icons';
import { colors, spacing } from '@/theme';

import { AppText } from './AppText';

type EmptyStateProps = {
  icon: IconName;
  title: string;
  description: string;
  /** Botão ou atalho exibido abaixo do texto. */
  action?: React.ReactNode;
};

/** Estado vazio de uma lista: o que é aquele espaço e como preenchê-lo. */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <View style={styles.root}>
      <Icon name={icon} size={24} strokeWidth={1.4} color={colors.textDim} />

      <AppText variant="bodyStrong" style={styles.title}>
        {title}
      </AppText>
      <AppText variant="supporting" color="textDim" style={styles.description}>
        {description}
      </AppText>

      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    paddingVertical: spacing.section,
    paddingHorizontal: spacing.section,
  },
  title: {
    marginTop: spacing.xl,
  },
  description: {
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  action: {
    marginTop: spacing.xxl,
  },
});
