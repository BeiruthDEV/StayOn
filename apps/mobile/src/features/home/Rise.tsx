import { useEffect, useState } from 'react';
import { Animated, Platform, type StyleProp, type ViewStyle } from 'react-native';

type RiseProps = {
  /** Quanto abaixo do lugar final o conteúdo começa, em px. */
  from: number;
  /** Tamanho inicial em relação ao final. */
  scale?: number;
  /** Troca o deslocamento por um simples aparecer. */
  still: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Traz o conteúdo até o lugar quando ele é montado. Quem usa troca a `key` a
 * cada passo da fila; os dados já mudaram antes, então nada espera a animação.
 */
export function Rise({ from, scale = 1, still, style, children }: RiseProps) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // Amortecimento crítico: chega sem balançar.
    const animation = Animated.spring(progress, {
      toValue: 1,
      stiffness: 210,
      damping: 29,
      mass: 1,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);

  const move = {
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [scale, 1] }) },
    ],
  };
  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });

  return (
    <Animated.View style={[style, { opacity, transformOrigin: 'left top' }, still ? null : move]}>
      {children}
    </Animated.View>
  );
}
