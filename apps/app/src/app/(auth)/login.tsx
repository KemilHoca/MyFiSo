import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiRequestError } from '@/api/errors';
import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { Button, Message, Paragraph, Screen, TextField, TextLink } from '@/ui/components';

export default function LoginScreen() {
  const { t } = useTranslation();
  const { login, completeMfa } = useAuth();
  const { errorText } = useErrorText();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [method, setMethod] = useState<'totp' | 'recovery_code'>('totp');
  const [code, setCode] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setExpired(false);
    try {
      await action();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = () =>
    run(async () => {
      const outcome = await login(email, password);
      if (outcome.challenge) {
        setChallenge(outcome.challenge);
        setPassword('');
      }
    });

  const submitCode = () =>
    run(async () => {
      if (!challenge) return;
      try {
        await completeMfa(challenge, method, code);
      } catch (caught) {
        setCode('');
        // Expired, used up (5 wrong codes) or already used: the password step starts again.
        if (caught instanceof ApiRequestError && caught.code === 'TOKEN_INVALID') {
          restart();
          setExpired(true);
          return;
        }
        throw caught;
      }
    });

  const restart = () => {
    setChallenge(null);
    setCode('');
    setError(null);
    setExpired(false);
  };

  if (challenge) {
    const recovery = method === 'recovery_code';
    return (
      <Screen title={t('mfa.loginTitle')}>
        {error ? <Message tone="error">{errorText(error)}</Message> : null}
        <Paragraph>{recovery ? t('mfa.loginRecoveryIntro') : t('mfa.loginIntro')}</Paragraph>
        <TextField
          label={recovery ? t('mfa.recoveryCode') : t('mfa.code')}
          value={code}
          onChangeText={setCode}
          autoCapitalize={recovery ? 'characters' : 'none'}
          autoComplete={recovery ? 'off' : 'one-time-code'}
          textContentType="oneTimeCode"
          keyboardType={recovery ? 'default' : 'number-pad'}
          inputMode={recovery ? 'text' : 'numeric'}
          maxLength={recovery ? 20 : 7}
          autoFocus
          onSubmitEditing={() => void submitCode()}
        />
        <Button label={t('mfa.verify')} onPress={() => void submitCode()} loading={busy} />
        <Button
          label={recovery ? t('mfa.useAuthenticator') : t('mfa.useRecoveryCode')}
          variant="secondary"
          onPress={() => {
            setMethod(recovery ? 'totp' : 'recovery_code');
            setCode('');
            setError(null);
          }}
        />
        <Button label={t('mfa.startOver')} variant="secondary" onPress={restart} />
      </Screen>
    );
  }

  return (
    <Screen title={t('login.title')}>
      {expired ? <Message tone="error">{t('mfa.challengeExpired')}</Message> : null}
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
        onSubmitEditing={() => void submitPassword()}
      />
      <Button label={t('login.submit')} onPress={() => void submitPassword()} loading={busy} />
      <TextLink href="/forgot-password" label={t('login.forgot')} />
      <TextLink href="/register" label={t('login.noAccount')} />
    </Screen>
  );
}
