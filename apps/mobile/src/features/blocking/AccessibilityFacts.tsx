import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components';
import { Icon, type IconName } from '@/icons';
import { colors, spacing } from '@/theme';

/**
 * O que a pessoa precisa saber antes de aceitar. O Google Play exige este aviso
 * completo: encurtar a forma pode, tirar informação não.
 */
const FACTS: readonly { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'eyeOff',
    title: 'Não lê sua tela',
    text: 'O serviço recebe só o identificador do app que abre, sem ler o conteúdo da tela.',
  },
  {
    icon: 'phone',
    title: 'Fica no aparelho',
    text: 'Guarda os apps escolhidos, até você removê-los, o modo e o fim da sessão. Não enviamos a lista nem o histórico de janelas a terceiros.',
  },
  {
    icon: 'lock',
    title: 'Você no controle',
    text: 'No foco, a opção Fechar volta à tela inicial e a Só avisar mostra um aviso. Desative quando quiser nos ajustes de Acessibilidade do Android.',
  },
];

export const ACCESSIBILITY_INTRO =
  'Escolha os apps que ficam de fora enquanto você foca. Com sua autorização, o StayOn consulta a lista de aplicativos e usa o serviço de Acessibilidade do Android.';

/** Como o StayOn usa a Acessibilidade, em três pontos. */
export function AccessibilityFacts() {
  return FACTS.map((fact, index) => (
    <View key={fact.title} style={[styles.fact, index > 0 && styles.divided]}>
      <Icon name={fact.icon} size={20} strokeWidth={1.6} color={colors.textMuted} />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{fact.title}</AppText>
        <AppText variant="caption" color="textMuted" style={styles.detail}>
          {fact.text}
        </AppText>
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  fact: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 14,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xxs,
  },
  detail: {
    lineHeight: 19,
  },
});
