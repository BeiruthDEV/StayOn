import { Redirect, Stack, usePathname } from 'expo-router';
import { usePreferences } from '@/state';
import { colors } from '@/theme';

export default function AppLayout() {
  const { preferences } = usePreferences();
  const path = usePathname();
  if (!preferences.onboarded && path !== '/onboarding') return <Redirect href="/onboarding" />;
  return (
    <Stack screenOptions={{
      headerShown: false,
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.text,
      headerShadowVisible: false,
    }}>
      <Stack.Screen name="feriados" options={{ headerShown: true, title: '' }} />
      <Stack.Screen name="feriado/[date]" options={{ headerShown: true, title: 'Feriado' }} />
      <Stack.Screen name="task/[id]" options={{ headerShown: true, title: 'Tarefa' }} />
    </Stack>
  );
}
