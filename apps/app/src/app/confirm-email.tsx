import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { api } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { useThemeColors } from '@/theme/use-theme-colors';
import { Button, Message, Paragraph, Screen } from '@/ui/components';

type Status = 'working' | 'success' | 'error';

/** Opened from the e-mail sent to a new address: `/confirm-email?token=…`. */
export default function ConfirmEmailScreen() {
  const { t } = useTranslation();
  const palette = useThemeColors();
  const router = useRouter();
  const { state, reload } = useAuth();
  const { errorText } = useErrorText();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [status, setStatus] = useState<Status>(token ? 'working' : 'error');
  const [error, setError] = useState<unknown>(null);
  const started = useRef(false);

  useEffect(() => {
    // Tokens are single use: never submit twice (e.g. React strict-mode double effects).
    if (!token || started.current) return;
    started.current = true;
    api
      .confirmEmailChange({ token })
      .then(() => setStatus('success'))
      .catch((caught: unknown) => {
        setError(caught);
        setStatus('error');
      });
  }, [token]);

  const next = async () => {
    if (state.status === 'signedIn') {
      await reload().catch(() => undefined);
      router.replace('/home');
    } else {
      router.replace('/login');
    }
  };

  return (
    <Screen title={t('confirmEmail.title')}>
      {status === 'working' ? (
        <>
          <ActivityIndicator color={palette.accent} />
          <Paragraph>{t('confirmEmail.working')}</Paragraph>
        </>
      ) : null}
      {status === 'success' ? <Message tone="info">{t('confirmEmail.success')}</Message> : null}
      {status === 'error' ? (
        <Message tone="error">{token ? errorText(error) : t('verify.missingToken')}</Message>
      ) : null}
      {status !== 'working' ? (
        <Button label={t('verify.continue')} onPress={() => void next()} />
      ) : null}
    </Screen>
  );
}
