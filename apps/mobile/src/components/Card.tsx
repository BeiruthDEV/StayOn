import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius } from '@/theme';

type CardProps = {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/** Superfície translúcida que agrupa conteúdo, separada só pela luz. */
export function Card({ style, children }: CardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 22,
  },
});
