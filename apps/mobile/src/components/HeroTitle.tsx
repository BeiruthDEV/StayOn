import { StyleSheet, useWindowDimensions } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './AppText';
import { heroSize } from './heroSize';

type HeroTitleProps = {
  children: string;
  /** Segunda linha, apagada, que completa a frase. */
  tail?: string;
  /** Maior tamanho permitido, quando o título divide a tela com outro destaque. */
  max?: number;
};

/** Frase principal da tela, no maior tamanho em que cabe. */
export function HeroTitle({ children, tail, max }: HeroTitleProps) {
  const { width, fontScale } = useWindowDimensions();
  const text = tail === undefined ? children : `${children}\n${tail}`;
  const fontSize = heroSize(text, (Math.min(width, 600) - spacing.screen * 2) / fontScale, max);

  const size = { fontSize, lineHeight: fontSize * 1.04, letterSpacing: fontSize * -0.038 };

  return (
    <AppText variant="hero" style={[styles.title, size]}>
      {children}
      {tail === undefined ? null : (
        <AppText variant="hero" color="textFaint" style={size}>
          {`\n${tail}`}
        </AppText>
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({
  title: {
    // A primeira letra fica alinhada, no olho, com o texto menor embaixo dela.
    marginLeft: -2,
  },
});
