import { StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components';
import { durationLabel } from '@/domain/usage';
import { colors } from '@/theme';

type FocusSummaryProps = {
  /** Sessões de foco encerradas hoje. */
  sessions: number;
  /** Segundos focados hoje. */
  seconds: number;
  onSeeInsights: () => void;
};

/** Resumo do foco de hoje, medido pelas sessões que a pessoa realmente fez. */
export function FocusSummary({ sessions, seconds, onSeeInsights }: FocusSummaryProps) {
  return (
    <View style={styles.container}>
      <View style={styles.rule} />
      <View style={styles.content}>
        {sessions === 0 ? (
          <AppText variant="supporting" color="textMuted">
            Nenhuma sessão de foco hoje ainda.
          </AppText>
        ) : (
          <AppText variant="supporting" color="textMuted">
            Você focou <AppText variant="supportingStrong">{durationLabel(seconds)}</AppText> hoje
            em <AppText variant="supportingStrong">{sessions}</AppText>{' '}
            {sessions === 1 ? 'sessão' : 'sessões'}.
          </AppText>
        )}

        <Button label="Ver insights" variant="link" onPress={onSeeInsights} style={styles.link} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 13,
    paddingTop: 18,
    paddingHorizontal: 2,
  },
  rule: {
    width: 2,
    borderRadius: 1,
    backgroundColor: colors.borderStrong,
  },
  content: {
    flex: 1,
  },
  link: {
    marginTop: 4,
  },
});
