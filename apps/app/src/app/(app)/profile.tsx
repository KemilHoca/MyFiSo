import {
  type Locale,
  type ProfileResponse,
  SOCIAL_LINKS_MAX,
  SUPPORTED_LOCALES,
} from '@myfiso/domain';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { api } from '@/api/client';
import { ApiRequestError } from '@/api/errors';
import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { useGuardedAction } from '@/auth/use-guarded-action';
import { spacing } from '@/theme/tokens';
import { useThemeColors } from '@/theme/use-theme-colors';
import { Button, Message, Paragraph, Screen, TextField, TextLink } from '@/ui/components';

interface Form {
  username: string;
  displayName: string;
  bio: string;
  links: string;
  locale: Locale;
}

/** Private profile managed by the account owner (PRD §5); there is no public page yet. */
export default function ProfileScreen() {
  const { t } = useTranslation();
  const palette = useThemeColors();
  const { state, reload } = useAuth();
  const { errorText, fieldText } = useErrorText();
  const { busy, error, run } = useGuardedAction();
  const [form, setForm] = useState<Form | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void run(async () => {
      setForm(toForm(await api.profile()));
    });
  }, [run]);

  if (state.status !== 'signedIn') return null;

  const update = (patch: Partial<Form>) => {
    setSaved(false);
    setForm((current) => (current ? { ...current, ...patch } : current));
  };

  const save = () =>
    run(async () => {
      if (!form) return;
      setSaved(false);
      const links = form.links
        .split('\n')
        .map((link) => link.trim())
        .filter((link) => link !== '');
      const profile = await api.updateProfile({
        ...(form.username.trim() ? { username: form.username } : {}),
        displayName: form.displayName,
        bio: form.bio,
        socialLinks: links,
        locale: form.locale,
      });
      // Show what the server stored (normalized username, trimmed text).
      setForm(toForm(profile));
      await reload();
      setSaved(true);
    });

  const linksError =
    error instanceof ApiRequestError
      ? Object.entries(error.fields).find(([field]) => field.startsWith('socialLinks'))?.[1]
      : undefined;
  const hasFieldErrors = error instanceof ApiRequestError && Object.keys(error.fields).length > 0;

  return (
    <Screen title={t('profile.title')}>
      <Paragraph muted>{t('profile.intro')}</Paragraph>
      {state.user.emailVerified ? null : (
        <Message tone="info">{t('errors.emailNotVerified')}</Message>
      )}
      {saved ? <Message tone="info">{t('profile.saved')}</Message> : null}
      {error && !hasFieldErrors ? <Message tone="error">{errorText(error)}</Message> : null}

      {form ? (
        <>
          <TextField
            label={t('profile.username')}
            value={form.username}
            onChangeText={(username) => update({ username })}
            autoCapitalize="none"
            autoComplete="username-new"
            autoCorrect={false}
            error={fieldText(error, 'username')}
          />
          <Paragraph muted>{t('profile.usernameHint')}</Paragraph>
          <TextField
            label={t('profile.displayName')}
            value={form.displayName}
            onChangeText={(displayName) => update({ displayName })}
            autoComplete="name"
            maxLength={60}
            error={fieldText(error, 'displayName')}
          />
          <TextField
            label={t('profile.bio')}
            value={form.bio}
            onChangeText={(bio) => update({ bio })}
            multiline
            numberOfLines={4}
            maxLength={320}
            error={fieldText(error, 'bio')}
          />
          <TextField
            label={t('profile.links')}
            value={form.links}
            onChangeText={(links) => update({ links })}
            multiline
            numberOfLines={3}
            autoCapitalize="none"
            autoCorrect={false}
            inputMode="url"
            error={
              linksError
                ? t('errors.urlInvalid')
                : fieldText(error, 'socialLinks') && t('profile.linksTooMany')
            }
          />
          <Paragraph muted>{t('profile.linksHint', { count: SOCIAL_LINKS_MAX })}</Paragraph>

          <Paragraph>{t('profile.language')}</Paragraph>
          <View style={styles.row}>
            {SUPPORTED_LOCALES.map((locale) => (
              <View key={locale} style={styles.flex}>
                <Button
                  label={t(`languages.${locale}`)}
                  variant={form.locale === locale ? 'primary' : 'secondary'}
                  onPress={() => update({ locale })}
                />
              </View>
            ))}
          </View>

          <Button label={t('profile.save')} loading={busy} onPress={() => void save()} />
        </>
      ) : busy ? (
        <ActivityIndicator color={palette.accent} />
      ) : null}

      <TextLink href="/home" label={t('security.back')} />
    </Screen>
  );
}

function toForm(profile: ProfileResponse): Form {
  return {
    username: profile.username ?? '',
    displayName: profile.displayName ?? '',
    bio: profile.bio ?? '',
    links: profile.socialLinks.join('\n'),
    locale: profile.locale,
  };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
