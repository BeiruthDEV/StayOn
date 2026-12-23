import { Tabs } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/icons';
import { colors, textVariants } from '@/theme';

/** Abas da navegação inferior, na ordem definida para o produto. */
const TABS: readonly { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Início', icon: 'home' },
  { name: 'routine', title: 'Rotina', icon: 'target' },
  { name: 'planner', title: 'Planejar', icon: 'planner' },
  { name: 'focus', title: 'Foco', icon: 'focus' },
  { name: 'insights', title: 'Insights', icon: 'insights' },
  { name: 'profile', title: 'Perfil', icon: 'profile' },
];

/** Altura que cabe ícone e rótulo sem cortar, fora a área do sistema. */
const BAR_HEIGHT = 58;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: styles.scene,
        tabBarStyle: [styles.tabBar, { height: BAR_HEIGHT + insets.bottom }],
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textDim,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, focused }) => (
              <Icon name={tab.icon} size={23} strokeWidth={focused ? 2 : 1.6} color={color} />
            ),
            tabBarLabel: ({ color, focused }) => (
              <Text
                style={[
                  focused ? textVariants.tabLabelActive : textVariants.tabLabel,
                  styles.label,
                  { color },
                ]}
              >
                {tab.title}
              </Text>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  scene: {
    backgroundColor: colors.background,
  },
  tabBar: {
    backgroundColor: colors.background,
    borderTopWidth: 1,
    // Na web a biblioteca aplica `borderColor` direto no elemento.
    borderColor: colors.border,
    paddingTop: 2,
  },
  label: {
    marginTop: 0,
  },
});
