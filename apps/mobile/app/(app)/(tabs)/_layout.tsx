import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';

import { TabBarSpace } from '@/components';
import { TabBar, type TabIconName } from '@/features/navigation';
import { useTabBarHeight } from '@/hooks/useTabBarHeight';
import { colors } from '@/theme';

/** Abas na ordem do produto. A última vira o botão redondo ao lado da barra. */
const TABS: readonly { name: string; title: string; icon: TabIconName }[] = [
  { name: 'index', title: 'Início', icon: 'home' },
  { name: 'routine', title: 'Rotina', icon: 'routine' },
  { name: 'planner', title: 'Planejar', icon: 'planner' },
  { name: 'focus', title: 'Foco', icon: 'focus' },
  { name: 'insights', title: 'Insights', icon: 'insights' },
  { name: 'profile', title: 'Perfil', icon: 'profile' },
];

const ICONS = Object.fromEntries(TABS.map((tab) => [tab.name, tab.icon]));

export default function TabsLayout() {
  const tabBarHeight = useTabBarHeight();

  return (
    <TabBarSpace.Provider value={tabBarHeight}>
      <Tabs
        screenOptions={{ headerShown: false, sceneStyle: styles.scene }}
        tabBar={({ state, descriptors, navigation }) => (
          <TabBar state={state} descriptors={descriptors} navigation={navigation} icons={ICONS} />
        )}
      >
        {TABS.map((tab) => (
          <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
        ))}
      </Tabs>
    </TabBarSpace.Provider>
  );
}

const styles = StyleSheet.create({
  scene: {
    backgroundColor: colors.background,
  },
});
