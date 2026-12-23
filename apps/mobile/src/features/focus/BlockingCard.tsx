import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon, AppText } from '@/components';
import { Icon } from '@/icons';
import { useBlockedApps, usePreferences } from '@/state';
import { colors, motion, radius, spacing } from '@/theme';

type BlockingCardProps = {
  /** Hora em que a sessão termina, HH:MM. */
  endsAt: string;
  onPress: () => void;
};

/** Diz o que acontece com os outros apps durante a sessão, e leva para mudar. */
export function BlockingCard({ endsAt, onPress }: BlockingCardProps) {
  const { packages, enabled } = useBlockedApps();
  const { preferences } = usePreferences();
  const count = packages.length;
  const one = count === 1;

  const [title, detail, action] =
    count === 0
      ? ['Bloquear apps', 'Escolha o que te distrai', 'Escolher']
      : !enabled
        ? ['Bloqueio desligado', one ? 'Esse app ainda abre' : 'Esses apps ainda abrem', 'Ligar']
        : [
            `${count} ${one ? 'app bloqueado' : 'apps bloqueados'}`,
            preferences.interventionLevel === 'Rígido'
              ? `${one ? 'Não abre' : 'Não abrem'} até as ${endsAt}`
              : 'Avisamos se você abrir',
            'Mudar',
          ];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}. ${action}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {count === 0 ? (
        <View style={styles.empty}>
          <Icon name="ban" size={21} strokeWidth={1.6} color={colors.text} />
        </View>
      ) : (
        <View style={[styles.icons, !enabled && styles.off]}>
          {packages.slice(0, 3).map((packageName, index) => (
            <View key={packageName} style={[styles.icon, index > 0 && styles.next]}>
              <AppIcon packageName={packageName} size={29} />
            </View>
          ))}
        </View>
      )}
      <View style={styles.text}>
        <AppText variant="supportingStrong">{title}</AppText>
        <AppText variant="caption" color="textMuted">
          {detail}
        </AppText>
      </View>
      <View style={[styles.action, !enabled && styles.pending]}>
        <AppText variant="captionMedium" color={enabled ? 'text' : 'accent'}>
          {action}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 76,
    paddingVertical: spacing.lg,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    borderRadius: 26,
    backgroundColor: colors.surfaceRaised,
  },
  icons: {
    flexDirection: 'row',
  },
  off: {
    opacity: 0.4,
  },
  icon: {
    padding: 2,
    borderRadius: 11,
    backgroundColor: colors.tray,
  },
  next: {
    marginLeft: -11,
  },
  empty: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  action: {
    height: 38,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  pending: {
    backgroundColor: `${colors.accent}24`,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
