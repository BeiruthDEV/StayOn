import { DarkTheme, ThemeProvider } from '@react-navigation/native';
import {
  Outfit_300Light,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FocusProvider } from '@/features/focus/useFocusSession';
import { StorageProvider } from '@/storage';

import {
  BlockedAppsProvider,
  BlocksProvider,
  EventsProvider,
  HabitsProvider,
  PreferencesProvider,
  RoutineProvider,
  SessionsProvider,
  TasksProvider,
  ToastProvider,
} from '@/state';
import { colors } from '@/theme';

/** Sem isto a navegação pinta de claro o que fica entre a tela e a barra de abas. */
const navigationTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.background, card: colors.background },
};

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Outfit_300Light,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
  });

  if (!fontsLoaded && !fontError) {
    return <View style={styles.splash} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <StorageProvider>
        <PreferencesProvider>
          <TasksProvider>
            <HabitsProvider>
              <BlocksProvider>
                <RoutineProvider>
                  <EventsProvider>
                    <SessionsProvider>
                      <BlockedAppsProvider>
                        <ToastProvider>
                          <FocusProvider>
                            <ThemeProvider value={navigationTheme}>
                              <Stack screenOptions={{ headerShown: false, contentStyle: styles.screen }} />
                            </ThemeProvider>
                          </FocusProvider>
                        </ToastProvider>
                      </BlockedAppsProvider>
                    </SessionsProvider>
                  </EventsProvider>
                </RoutineProvider>
              </BlocksProvider>
            </HabitsProvider>
          </TasksProvider>
        </PreferencesProvider>
      </StorageProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screen: {
    backgroundColor: colors.background,
  },
});