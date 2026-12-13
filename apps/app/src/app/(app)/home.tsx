import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { Button, Message, Paragraph, Screen, TextLink } from '@/ui/components';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { state, logout } = useAuth();
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (state.status !== 'signedIn') return null;
  const { user } = state;

  const resend = async () => {
    setBusy(true);
    try {
      await api.resendVerification({ email: user.email });
      setResent(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t('account.title')}>
      <Paragraph>{t('account.signedInAs', { email: user.email })}</Paragraph>
      {user.emailVerified ? null : (
        <>
          <Message tone="info">{t('verify.notVerified')}</Message>
          {resent ? (
            <Paragraph muted>{t('verify.resent')}</Paragraph>
          ) : (
            <Button
              label={t('verify.resend')}
              variant="secondary"
              onPress={() => void resend()}
              loading={busy}
            />
          )}
        </>
      )}
      <Paragraph muted>{t('account.placeholder')}</Paragraph>
      <TextLink href="/profile" label={t('profile.title')} />
      <TextLink href="/account" label={t('accountSettings.title')} />
      <TextLink href="/security" label={t('security.title')} />
      <TextLink href="/sessions" label={t('sessions.title')} />
      <Button label={t('account.logout')} variant="secondary" onPress={() => void logout()} />
    </Screen>
  );
}
