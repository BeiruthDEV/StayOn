import { useContext } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

import { Ambient } from './Ambient';
import { TabBarSpace } from './TabBarSpace';

type ScreenProps = {
  /** Envolve o conteúdo em ScrollView. Telas imersivas usam `false`. */
  scroll?: boolean;
  /** Espaço extra no fim do scroll, além da safe area. */
  bottomInset?: number;
  contentStyle?: StyleProp<ViewStyle>;
  /** Intensidade da luz de fundo, de 0 a 1. */
  glow?: number;
  children: React.ReactNode;
};

/**
 * Contêiner de tela: fundo do app, padding horizontal padrão e safe area do topo.
 * Nas abas, reserva no fim o espaço da navegação flutuante.
 */
export function Screen({ scroll = true, bottomInset = 0, contentStyle, glow, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const tabBar = useContext(TabBarSpace);
  const padding = { paddingTop: insets.top + spacing.md, paddingBottom: bottomInset + tabBar };

  if (!scroll) {
    return (
      <View style={styles.root}>
        <Ambient strength={glow} />
        <View style={[styles.fill, styles.content, padding, contentStyle]}>{children}</View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Ambient strength={glow} />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.content, padding, contentStyle]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    // Em telas largas a coluna para de crescer e fica no meio.
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    paddingHorizontal: spacing.screen,
  },
});
