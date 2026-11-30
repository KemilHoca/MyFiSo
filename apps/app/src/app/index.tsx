import { Redirect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth-context';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '@/i18n/resolve-language';
import { radius, spacing, typography } from '@/theme/tokens';
import { useThemeColors } from '@/theme/use-theme-colors';
import { Button } from '@/ui/components';

export default function WelcomeScreen() {
  const { t, i18n } = useTranslation();
  const palette = useThemeColors();
  const router = useRouter();
  const { state } = useAuth();
  const current = i18n.language as SupportedLanguage;

  if (state.status === 'signedIn') return <Redirect href="/home" />;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.background }]}>
      <View style={styles.hero}>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
          {t('app.name')}
        </Text>
        <Text style={[styles.subtitle, { color: palette.accent }]}>{t('app.tagline')}</Text>
        <Text style={[styles.body, { color: palette.text }]}>{t('app.slogan')}</Text>
        <Text style={[styles.caption, { color: palette.textSecondary }]}>{t('home.status')}</Text>
      </View>

      {state.status === 'loading' ? (
        <ActivityIndicator color={palette.accent} style={styles.actions} />
      ) : (
        <View style={styles.actions}>
          <Button label={t('home.signIn')} onPress={() => router.push('/login')} />
          <Button
            label={t('home.createAccount')}
            variant="secondary"
            onPress={() => router.push('/register')}
          />
        </View>
      )}

      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('home.languageLabel')}
        style={styles.languages}
      >
        {SUPPORTED_LANGUAGES.map((language) => {
          const selected = language === current;
          return (
            <Pressable
              key={language}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={t('home.switchTo', { language: t(`languages.${language}`) })}
              onPress={() => void i18n.changeLanguage(language)}
              style={[
                styles.languageButton,
                { borderColor: palette.accent },
                selected && { backgroundColor: palette.accent },
              ]}
            >
              <Text
                style={[styles.body, { color: selected ? palette.accentContrast : palette.text }]}
              >
                {t(`languages.${language}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.sm, maxWidth: 640 },
  title: { ...typography.title, textAlign: 'center' },
  subtitle: { ...typography.subtitle, textAlign: 'center' },
  body: { ...typography.body, textAlign: 'center' },
  caption: { ...typography.caption, textAlign: 'center', marginTop: spacing.md },
  actions: { width: '100%', maxWidth: 320, gap: spacing.sm, marginTop: spacing.xl },
  languages: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  languageButton: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
});
