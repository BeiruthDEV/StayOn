import { StyleSheet, View } from 'react-native';

import { Icon } from '@/icons';
import { colors, radius } from '@/theme';

type CheckboxProps = {
  checked: boolean;
  size?: number;
  /** Contorno âmbar, para o item que está acontecendo agora. */
  highlighted?: boolean;
};

/**
 * Indicador circular de conclusão usado em tarefas e hábitos.
 * Visual apenas — o toque e o papel de checkbox ficam na linha que o contém,
 * para o leitor de tela não encontrar um controle dentro de outro.
 */
export function Checkbox({ checked, size = 22, highlighted = false }: CheckboxProps) {
  return (
    <View style={[
        styles.box,
        { width: size, height: size },
        checked ? styles.checked : styles.unchecked,
        highlighted && !checked && styles.highlighted,
      ]}>
      {checked ? <Icon name="check" size={Math.round(size * 0.6)} strokeWidth={2.4} color={colors.onLight} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: {
    borderColor: colors.fillLight,
    backgroundColor: colors.fillLight,
  },
  highlighted: {
    borderColor: colors.accent,
  },
  unchecked: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.transparent,
  },
});
