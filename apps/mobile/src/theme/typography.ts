import type { TextStyle } from 'react-native';

/**
 * Famílias da fonte Outfit carregadas em app/_layout.tsx.
 * No React Native o peso vem da família, não de fontWeight.
 */
export const fontFamily = {
  light: 'Outfit_300Light',
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semiBold: 'Outfit_600SemiBold',
} as const;

/**
 * Variantes tipográficas. Quanto maior o texto, mais fino o traço e mais
 * fechado o espaço entre letras; rótulos usam caixa normal.
 */
export const textVariants = {
  /** Frase principal do Início; o tamanho final depende do texto. */
  hero: { fontFamily: fontFamily.regular, fontSize: 56, lineHeight: 58, letterSpacing: -2.1 },
  /** Próximas coisas do dia, abaixo da frase principal. */
  queue: { fontFamily: fontFamily.regular, fontSize: 28, lineHeight: 35, letterSpacing: -0.6 },
  /** O que já foi feito, acima dela. */
  queueDone: { fontFamily: fontFamily.regular, fontSize: 21, lineHeight: 27, letterSpacing: -0.3 },
  /** Número principal de um cartão. */
  figure: { fontFamily: fontFamily.light, fontSize: 60, lineHeight: 66, letterSpacing: -1.8 },
  /** Título de tela. */
  display: { fontFamily: fontFamily.regular, fontSize: 34, letterSpacing: -0.7 },
  /** Título de cartão e de painel. */
  title: { fontFamily: fontFamily.regular, fontSize: 24, letterSpacing: -0.3 },
  /** Título de seção. */
  sectionTitle: { fontFamily: fontFamily.medium, fontSize: 18, letterSpacing: -0.1 },
  /** Número do dia no topo da semana. */
  dayNumber: { fontFamily: fontFamily.regular, fontSize: 17, letterSpacing: -0.2 },
  body: { fontFamily: fontFamily.regular, fontSize: 16 },
  bodyStrong: { fontFamily: fontFamily.medium, fontSize: 16 },
  /** Texto de apoio, com entrelinha folgada. */
  supporting: { fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 22 },
  supportingStrong: { fontFamily: fontFamily.medium, fontSize: 15 },
  caption: { fontFamily: fontFamily.regular, fontSize: 13, letterSpacing: 0.1 },
  captionMedium: { fontFamily: fontFamily.medium, fontSize: 14, letterSpacing: 0.1 },
  captionStrong: { fontFamily: fontFamily.semiBold, fontSize: 13, letterSpacing: 0.1 },
  /** Etiqueta de tarefa. */
  tag: { fontFamily: fontFamily.regular, fontSize: 13, letterSpacing: 0.1 },
  /** Linha pequena acima de um título. */
  overline: { fontFamily: fontFamily.regular, fontSize: 14, letterSpacing: 0.1 },
  /** Rótulo de campo, de cartão e de etiqueta. */
  overlineSmall: { fontFamily: fontFamily.medium, fontSize: 13, letterSpacing: 0.1 },
  /** Rótulo da navegação inferior. */
  tabLabel: { fontFamily: fontFamily.regular, fontSize: 11, letterSpacing: 0.1 },
  tabLabelActive: { fontFamily: fontFamily.medium, fontSize: 10, letterSpacing: 0 },
} as const satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textVariants;
