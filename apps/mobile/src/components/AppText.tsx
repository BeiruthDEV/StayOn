import { Text, type StyleProp, type TextStyle } from 'react-native';

import { colors, textVariants, type TextVariant } from '@/theme';

/** Cores de texto permitidas — evita cor arbitrária espalhada pelas telas. */
export type TextColor =
  'text' | 'textMuted' | 'textDim' | 'textFaint' | 'onLight' | 'accent' | 'danger' | 'success';

type AppTextProps = {
  variant?: TextVariant;
  color?: TextColor;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  /** Permite selecionar e copiar o texto. */
  selectable?: boolean;
  /** `alert` faz o leitor de tela anunciar o texto assim que ele aparece. */
  accessibilityRole?: 'alert' | 'header';
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
};

/** Texto da aplicação. Aplica a variante tipográfica e a cor do tema. */
export function AppText({
  variant = 'body',
  color = 'text',
  numberOfLines,
  adjustsFontSizeToFit,
  selectable,
  accessibilityRole,
  style,
  children,
}: AppTextProps) {
  return (
    <Text
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      selectable={selectable}
      accessibilityRole={accessibilityRole}
      accessibilityLiveRegion={accessibilityRole === 'alert' ? 'polite' : undefined}
      style={[textVariants[variant], { color: colors[color] }, style]}
    >
      {children}
    </Text>
  );
}
