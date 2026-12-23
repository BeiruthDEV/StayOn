import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon, AppText, Card } from '@/components';
import type { InterventionLevel } from '@/domain/preferences';
import { Icon } from '@/icons';
import { useBlockedApps, usePreferences } from '@/state';
import { colors, motion, spacing } from '@/theme';

const CHOICES: readonly { level: InterventionLevel; title: string; detail: string }[] = [
  { level: 'Rígido', title: 'Fechar', detail: 'Volta para a tela inicial' },
  { level: 'Suave', title: 'Só avisar', detail: 'Você decide se continua' },
];

/** Quais apps ficam barrados e o que acontece ao tentar abrir um deles. */
export function BlockingSettings() {
  const router = useRouter();
  const { preferences, setInterventionLevel } = usePreferences();
  const blocked = useBlockedApps();
  if (!blocked.available) return null;

  const count = blocked.packages.length;
  const summary =
    count === 0
      ? 'Escolha o que te distrai'
      : !blocked.enabled
        ? 'Bloqueio desligado'
        : `${count} ${count === 1 ? 'app' : 'apps'} durante o foco`;

  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => router.navigate('/blocked-apps')}
        accessibilityRole="button"
        accessibilityLabel={`Apps bloqueados: ${summary}`}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      >
        <View style={styles.titles}>
          <AppText variant="sectionTitle">Apps bloqueados</AppText>
          <AppText variant="caption" color="textDim">
            {summary}
          </AppText>
        </View>
        <View style={styles.icons}>
          {blocked.packages.slice(0, 3).map((packageName) => (
            <AppIcon key={packageName} packageName={packageName} size={30} />
          ))}
        </View>
        <Icon name="chevronRight" size={16} strokeWidth={1.8} color={colors.textDim} />
      </Pressable>

      <AppText variant="caption" color="textMuted" style={styles.question}>
        Se você tentar abrir um deles:
      </AppText>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {CHOICES.map((choice) => {
          const selected = preferences.interventionLevel === choice.level;
          return (
            <Pressable
              key={choice.level}
              onPress={() => setInterventionLevel(choice.level)}
              accessibilityRole="radio"
              aria-checked={selected}
              style={({ pressed }) => [
                styles.choice,
                selected && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <AppText variant="bodyStrong" color={selected ? 'accent' : 'text'}>
                {choice.title}
              </AppText>
              <AppText variant="caption" color="textDim">
                {choice.detail}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.screen,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  titles: {
    flex: 1,
    minWidth: 0,
  },
  icons: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  question: {
    marginTop: spacing.screen,
    marginBottom: spacing.lg,
  },
  choices: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  choice: {
    flex: 1,
    minWidth: 0,
    padding: spacing.xl,
    gap: spacing.xs,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selected: {
    borderColor: colors.accent,
    backgroundColor: `${colors.accent}24`,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
