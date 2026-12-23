import type { Tabs } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';

import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { usePreferences } from '@/state';
import { BottomFade } from '@/components';
import { radius, shadows, tabBar } from '@/theme';

import { Glass } from './Glass';
import { TabBarItem } from './TabBarItem';
import type { TabIconName } from './TabIcon';

type NavigatorProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

type TabBarProps = Pick<NavigatorProps, 'state' | 'descriptors' | 'navigation'> & {
  icons: Readonly<Record<string, TabIconName>>;
};

/** Folga lateral entre a barra e a primeira aba. */
const PADDING = 6;
const LENS_HEIGHT = tabBar.height - tabBar.lensInset * 2;
const NATIVE_DRIVER = Platform.OS !== 'web';
/** Movimento, em px, a partir do qual o toque vira arraste. */
const DRAG_START = 8;

/**
 * Navegação inferior de vidro: as abas do dia a dia numa pílula e a última, o
 * Perfil, num botão redondo ao lado. Uma lente marca a aba atual. Ela cresce sob
 * o dedo, pode ser arrastada pela barra e assenta na aba mais próxima.
 */
export function TabBar({ state, descriptors, navigation, icons }: TabBarProps) {
  const { width: screen } = useWindowDimensions();
  const height = useTabBarHeight();
  const reducedMotion = useReducedMotion();
  const { preferences } = usePreferences();

  const width = Math.max(0, Math.min(screen - tabBar.margin * 2, tabBar.maxWidth));
  const pillWidth = Math.max(0, width - tabBar.height - tabBar.gap);
  const last = state.routes.length - 1;
  const itemWidth = Math.max(0, (pillWidth - PADDING * 2) / last);
  const lensWidth = Math.min(itemWidth + 2, 54);

  /** Posição da lente em cada aba. */
  const stops = useMemo(
    () =>
      Array.from({ length: last + 1 }, (_, index) => {
        const center =
          index === last ? width - tabBar.height / 2 : PADDING + itemWidth * (index + 0.5);
        return center - lensWidth / 2;
      }),
    [last, width, itemWidth, lensWidth],
  );
  const target = stops[state.index] ?? 0;

  const [x] = useState(() => new Animated.Value(target));
  const [lift] = useState(() => new Animated.Value(0));
  const lastWidth = useRef(width);

  useEffect(() => {
    // Girar ou redimensionar a tela só reposiciona; quem desliza é a troca de aba.
    if (reducedMotion || lastWidth.current !== width) {
      lastWidth.current = width;
      x.setValue(target);
      return;
    }
    settle(x, target);
  }, [target, width, reducedMotion, x]);

  const raise = (toValue: 0 | 1) => {
    if (reducedMotion) return;
    Animated.spring(lift, {
      toValue,
      stiffness: 320,
      damping: 16,
      mass: 1,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  };

  const open = (index: number) => {
    const route = state.routes[index];
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (index !== state.index && !event.defaultPrevented) {
      navigation.navigate(route.name, route.params);
    }
  };

  const drag = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      Math.abs(dx) > DRAG_START && Math.abs(dx) > Math.abs(dy),
    onPanResponderGrant: () => raise(1),
    onPanResponderMove: (_, { dx }) => {
      const end = stops[last] ?? 0;
      x.setValue(Math.max(stops[0] ?? 0, Math.min(end, target + dx)));
    },
    onPanResponderRelease: (_, { dx, vx }) => {
      raise(0);
      // Um gesto rápido vai mais longe do que o dedo andou.
      const landing = target + dx + vx * 60;
      const nearest = stops.reduce(
        (best, stop, index) =>
          Math.abs(stop - landing) < Math.abs((stops[best] ?? 0) - landing) ? index : best,
        0,
      );
      if (nearest === state.index) settle(x, target);
      else open(nearest);
    },
    onPanResponderTerminate: () => {
      raise(0);
      settle(x, target);
    },
  });

  const current = state.routes[state.index];
  const barStyle = current && StyleSheet.flatten(descriptors[current.key]?.options.tabBarStyle);
  if (barStyle && 'display' in barStyle && barStyle.display === 'none') return null;

  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });

  return (
    <>
      <BottomFade height={height + 12} />
      <View
        style={[styles.root, { bottom: height - tabBar.height, width, marginLeft: -width / 2 }]}
        {...drag.panHandlers}
      >
        <View style={styles.pill}>
          <Glass width={pillWidth} height={tabBar.height} radius={tabBar.height / 2} />
        </View>
        <View style={styles.circle}>
          <Glass width={tabBar.height} height={tabBar.height} radius={tabBar.height / 2} />
        </View>

        {/* Irmã da barra, e não filha: assim ela enxerga e entorta o vidro de trás. */}
        <Animated.View
          style={[styles.lens, { transform: [{ translateX: x }, { scale }] }]}
          pointerEvents="none"
        >
          <Glass lens width={lensWidth} height={LENS_HEIGHT} radius={tabBar.lensRadius} />
        </Animated.View>

        <View role="tablist" style={StyleSheet.absoluteFill}>
          {state.routes.map((route, index) => (
            <TabBarItem
              key={route.key}
              title={descriptors[route.key]?.options.title ?? route.name}
              icon={icons[route.name] ?? 'home'}
              photo={index === last ? preferences.photo : undefined}
              focused={index === state.index}
              left={index === last ? width - tabBar.height : PADDING + itemWidth * index}
              width={index === last ? tabBar.height : itemWidth}
              still={reducedMotion}
              onPressIn={() => raise(1)}
              onPressOut={() => raise(0)}
              onPress={() => open(index)}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
            />
          ))}
        </View>
      </View>
    </>
  );
}

/** Leva a lente até a aba com um leve balanço na chegada. */
function settle(x: Animated.Value, toValue: number) {
  Animated.spring(x, {
    toValue,
    stiffness: 230,
    damping: 21,
    mass: 1,
    useNativeDriver: NATIVE_DRIVER,
  }).start();
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: '50%',
    height: tabBar.height,
    // Arrastar com o mouse não pode virar seleção de texto.
    userSelect: 'none',
  },
  pill: {
    position: 'absolute',
    left: 0,
    borderRadius: radius.pill,
    ...shadows.floating,
    // No Android a sombra apareceria por dentro do vidro.
    elevation: 0,
  },
  circle: {
    position: 'absolute',
    right: 0,
    borderRadius: radius.pill,
    ...shadows.floating,
    elevation: 0,
  },
  lens: {
    position: 'absolute',
    left: 0,
    top: tabBar.lensInset,
  },
});
