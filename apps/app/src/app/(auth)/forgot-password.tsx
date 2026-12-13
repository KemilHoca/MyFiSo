import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/api/client';
import { useErrorText } from '@/auth/error-text';
import { Button, Message, Paragraph, Screen, TextField, TextLink } from '@/ui/components';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const { errorText, fieldText } = useErrorText();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.forgotPassword({ email });
      setSent(true);
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const emailError = fieldText(error, 'email');
  return (
    <Screen title={t('forgot.title')}>
      {sent ? (
        <Message tone="info">{t('forgot.sent')}</Message>
      ) : (
        <>
          <Paragraph>{t('forgot.intro')}</Paragraph>
          {error && !emailError ? <Message tone="error">{errorText(error)}</Message> : null}
          <TextField
            label={t('fields.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            error={emailError}
            onSubmitEditing={() => void submit()}
          />
          <Button label={t('forgot.submit')} onPress={() => void submit()} loading={busy} />
        </>
      )}
      <TextLink href="/login" label={t('forgot.back')} />
    </Screen>
  );
}
