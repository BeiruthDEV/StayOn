import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card } from '@/components';
import { Icon } from '@/icons';
import { colors, radius, spacing } from '@/theme';

import { ACCESSIBILITY_INTRO, AccessibilityFacts } from './AccessibilityFacts';

type BlockingConsentProps = {
  onAccept: () => void;
  onDecline: () => void;
};

/** Primeiro acesso: explica o bloqueio e pede o aceite antes de qualquer leitura. */
export function BlockingConsent({ onAccept, onDecline }: BlockingConsentProps) {
  return (
    <>
      <View style={styles.hero}>
        <View style={styles.orb}>
          <Icon name="shield" size={30} strokeWidth={1.4} color={colors.accent} />
        </View>
        <AppText variant="display" style={styles.title}>
          Foco sem distração
        </AppText>
        <AppText variant="supporting" color="textMuted" style={styles.centered}>
          {ACCESSIBILITY_INTRO}
        </AppText>
      </View>

      <Card style={styles.card}>
        <AccessibilityFacts />
      </Card>

      <View style={styles.actions}>
        <Button label="Aceitar e escolher apps" onPress={onAccept} />
        <Button
          label="Continuar sem bloqueio"
          variant="ghost"
          onPress={onDecline}
          style={styles.decline}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    marginBottom: spacing.screen,
  },
  orb: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: spacing.xxl,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  card: {
    paddingVertical: spacing.sm,
  },
  // Os botões ficam no pé da tela quando sobra espaço.
  actions: {
    marginTop: 'auto',
    paddingTop: spacing.screen,
  },
  decline: {
    alignSelf: 'center',
    marginTop: spacing.xxl,
  },
});
