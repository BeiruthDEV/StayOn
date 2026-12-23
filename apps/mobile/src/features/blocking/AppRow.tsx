import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon, AppText, Toggle } from '@/components';
import type { InstalledApp } from '@/state';
import { colors, motion, radius } from '@/theme';

type AppRowProps = {
  app: InstalledApp;
  blocked: boolean;
  onToggle: () => void;
  first: boolean;
  last: boolean;
};

/**
 * Aplicativo com o ícone real e a chave de bloqueio. A lista só monta o que está
 * na tela, então cada linha desenha a sua parte do cartão.
 */
export function AppRow({ app, blocked, onToggle, first, last }: AppRowProps) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityLabel={app.label}
      aria-checked={blocked}
      style={[styles.row, first && styles.first, last && styles.last]}
    >
      {({ pressed }) => (
        <View style={[styles.content, !last && styles.divided, pressed && styles.pressed]}>
          <AppIcon packageName={app.packageName} label={app.label} />
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
            {app.label}
          </AppText>
          <Toggle on={blocked} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
  },
  first: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  last: {
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 62,
  },
  divided: {
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
  name: {
    flex: 1,
    minWidth: 0,
  },
});
