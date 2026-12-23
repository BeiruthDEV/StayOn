import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, motion } from '@/theme';

import { AppText } from './AppText';

type ListRowProps = {
  title: string;
  onPress: () => void;
  /** Ação secundária no toque longo, normalmente editar. */
  onLongPress?: () => void;
  /** Elemento à esquerda: checkbox ou ícone. */
  leading?: React.ReactNode;
  /**
   * Ações próprias, com toque separado do toque da linha. Ficam ao lado dela,
   * nunca dentro: botão dentro de botão confunde o leitor de tela.
   */
  leadingAction?: React.ReactNode;
  trailingAction?: React.ReactNode;
  /** Presente quando tocar na linha marca e desmarca: ela vira um checkbox. */
  checked?: boolean;
  /** Texto de apoio abaixo do título. */
  subtitle?: string;
  /** Elemento à direita: etiqueta, progresso ou contagem. */
  trailing?: React.ReactNode;
  /** Aplica cor apagada no título (item concluído). */
  completed?: boolean;
  /** Risca o título — o protótipo usa risco apenas em tarefas. */
  strikethrough?: boolean;
  /** Reduz a opacidade da linha inteira (item pausado). */
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Linha de lista com separador inferior — base das listas da Home. */
export function ListRow({
  title,
  onPress,
  onLongPress,
  leading,
  leadingAction,
  trailingAction,
  checked,
  subtitle,
  trailing,
  completed = false,
  strikethrough = false,
  muted = false,
  style,
}: ListRowProps) {
  const beside = Boolean(leadingAction || trailingAction);
  const touchable = (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
      aria-checked={checked}
      style={({ pressed }) => [
        styles.row,
        beside ? styles.rowBeside : styles.rowAlone,
        muted && styles.muted,
        pressed && styles.pressed,
        !beside && style,
      ]}
    >
      {leading}
      <View style={styles.content}>
        <AppText
          variant={subtitle ? 'bodyStrong' : 'body'}
          color={completed ? 'textDim' : 'text'}
          style={strikethrough && styles.strikethrough}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textDim" style={styles.subtitle}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </Pressable>
  );

  if (!beside) return touchable;

  return (
    <View style={[styles.split, style]}>
      {leadingAction}
      {touchable}
      {trailingAction}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 14,
  },
  rowAlone: {
    paddingHorizontal: 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  rowBeside: {
    flex: 1,
    minWidth: 0,
  },
  split: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  subtitle: {
    marginTop: 2,
  },
  strikethrough: {
    textDecorationLine: 'line-through',
  },
  muted: {
    opacity: 0.55,
  },
  pressed: {
    opacity: motion.pressedOpacity,
  },
});
