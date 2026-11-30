import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { Button, Message, Screen, TextField, TextLink } from '@/ui/components';

export default function LoginScreen() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const { errorText } = useErrorText();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t('login.title')}>
      {error ? <Message tone="error">{errorText(error)}</Message> : null}
      <TextField
        label={t('fields.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        inputMode="email"
      />
      <TextField
        label={t('fields.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={() => void submit()}
      />
      <Button label={t('login.submit')} onPress={() => void submit()} loading={busy} />
      <TextLink href="/forgot-password" label={t('login.forgot')} />
      <TextLink href="/register" label={t('login.noAccount')} />
    </Screen>
  );
}
