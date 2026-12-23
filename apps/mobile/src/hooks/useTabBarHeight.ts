import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabBar } from '@/theme';

/** Quanto a barra flutuante ocupa no pé da tela, com o respiro. */
export function useTabBarHeight() {
  const insets = useSafeAreaInsets();
  return tabBar.height + Math.max(insets.bottom, tabBar.margin);
}
