import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/api/client';
import { useErrorText } from '@/auth/error-text';
import { Button, Message, Paragraph, Screen, TextField, TextLink } from '@/ui/components';

/** Opened from the reset e-mail: `/reset-password?token=…`. */
export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { errorText, fieldText } = useErrorText();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword({ token, newPassword: password });
      await api.clearLocalSession();
      setDone(true);
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <Screen title={t('reset.title')}>
        <Message tone="error">{t('verify.missingToken')}</Message>
        <TextLink href="/forgot-password" label={t('forgot.title')} />
      </Screen>
    );
  }

  if (done) {
    return (
      <Screen title={t('reset.title')}>
        <Message tone="info">{t('reset.done')}</Message>
        <TextLink href="/login" label={t('login.title')} />
      </Screen>
    );
  }

  const passwordError = fieldText(error, 'newPassword');
  return (
    <Screen title={t('reset.title')}>
      <Paragraph>{t('reset.intro')}</Paragraph>
      {error && !passwordError ? <Message tone="error">{errorText(error)}</Message> : null}
      <TextField
        label={t('fields.newPassword')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={passwordError}
      />
      <Paragraph muted>{t('fields.passwordHint')}</Paragraph>
      <Button label={t('reset.submit')} onPress={() => void submit()} loading={busy} />
    </Screen>
  );
}
