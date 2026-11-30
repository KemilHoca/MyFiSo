import { LEGAL_DOCUMENTS } from '@myfiso/domain';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { api } from '@/api/client';
import { useErrorText } from '@/auth/error-text';
import { resolveLanguage } from '@/i18n/resolve-language';
import { radius, spacing, typography } from '@/theme/tokens';
import { useThemeColors } from '@/theme/use-theme-colors';
import { Button, Message, Paragraph, Screen, TextField, TextLink } from '@/ui/components';

export default function RegisterScreen() {
  const { t, i18n } = useTranslation();
  const palette = useThemeColors();
  const { errorText, fieldText } = useErrorText();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // PRD §20: the consent checkbox is never pre-selected.
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [consentMissing, setConsentMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setError(null);
    if (!accepted) {
      setConsentMissing(true);
      return;
    }
    setBusy(true);
    try {
      await api.register({
        email,
        password,
        locale: resolveLanguage([i18n.language]),
        acceptedDocuments: {
          terms: LEGAL_DOCUMENTS.terms.version,
          privacy: LEGAL_DOCUMENTS.privacy.version,
        },
      });
      setDone(true);
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Screen title={t('register.title')}>
        <Message tone="info">{t('register.done')}</Message>
        <TextLink href="/login" label={t('register.haveAccount')} />
      </Screen>
    );
  }

  const emailError = fieldText(error, 'email');
  const passwordError = fieldText(error, 'password');

  return (
    <Screen title={t('register.title')}>
      {error && !emailError && !passwordError ? (
        <Message tone="error">{errorText(error)}</Message>
      ) : null}
      <TextField
        label={t('fields.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        inputMode="email"
        error={emailError}
      />
      <TextField
        label={t('fields.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={passwordError}
      />
      <Paragraph muted>{t('fields.passwordHint')}</Paragraph>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: accepted }}
        accessibilityLabel={`${t('register.acceptPrefix')} ${t('register.terms')}, ${t('register.privacy')}`}
        onPress={() => {
          setAccepted((value) => !value);
          setConsentMissing(false);
        }}
        style={styles.consentRow}
      >
        <View
          style={[
            styles.checkbox,
            { borderColor: consentMissing ? palette.danger : palette.accent },
            accepted && { backgroundColor: palette.accent },
          ]}
        >
          {accepted ? <Text style={{ color: palette.accentContrast }}>✓</Text> : null}
        </View>
        <Text style={[styles.consentText, { color: palette.text }]}>
          {t('register.acceptPrefix')}
        </Text>
      </Pressable>
      <View style={styles.legalLinks}>
        <TextLink href="/legal/terms" label={t('register.terms')} />
        <TextLink href="/legal/privacy" label={t('register.privacy')} />
      </View>
      {consentMissing ? <Message tone="error">{t('register.acceptRequired')}</Message> : null}

      <Button label={t('register.submit')} onPress={() => void submit()} loading={busy} />
      <TextLink href="/login" label={t('register.haveAccount')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentText: { ...typography.body, flexShrink: 1 },
  legalLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingLeft: 32 },
});
