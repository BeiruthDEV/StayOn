import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  useFonts,
} from '@expo-google-fonts/geist';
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

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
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
                            <Stack screenOptions={{ headerShown: false, contentStyle: styles.screen }} />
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