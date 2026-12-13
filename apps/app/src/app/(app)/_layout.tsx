import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAuth } from '@/auth/auth-context';
import { useThemeColors } from '@/theme/use-theme-colors';

/** Signed-in area. Users with outdated legal consent must accept the new versions first. */
export default function AppLayout() {
  const { state } = useAuth();
  const palette = useThemeColors();

  if (state.status === 'loading') {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette.background,
        }}
      >
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }
  if (state.status === 'signedOut') return <Redirect href="/login" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={state.user.consentRequired}>
        <Stack.Screen name="consent" />
      </Stack.Protected>
      <Stack.Protected guard={!state.user.consentRequired}>
        <Stack.Screen name="home" />
      </Stack.Protected>
    </Stack>
  );
}
