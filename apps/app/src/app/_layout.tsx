import '@/i18n';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from '@/auth/auth-context';
import { colors } from '@/theme/tokens';
import { useColorSchemeName } from '@/theme/use-theme-colors';

export default function RootLayout() {
  const scheme = useColorSchemeName();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const palette = colors[scheme];

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          background: palette.background,
          card: palette.surface,
          text: palette.text,
          primary: palette.accent,
          border: palette.border,
        },
      }}
    >
      <AuthProvider>
        <Stack screenOptions={{ headerShown: false }} />
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      </AuthProvider>
    </ThemeProvider>
  );
}
