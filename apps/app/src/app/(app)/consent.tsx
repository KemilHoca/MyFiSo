import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { Button, Message, Paragraph, Screen, TextLink } from '@/ui/components';

export default function ConsentScreen() {
  const { t } = useTranslation();
  const { acceptConsent, logout } = useAuth();
  const { errorText } = useErrorText();
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      await acceptConsent();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t('consent.title')}>
      <Paragraph>{t('consent.intro')}</Paragraph>
      <TextLink href="/legal/terms" label={t('register.terms')} />
      <TextLink href="/legal/privacy" label={t('register.privacy')} />
      {error ? <Message tone="error">{errorText(error)}</Message> : null}
      <Button label={t('consent.accept')} onPress={() => void accept()} loading={busy} />
      <Button label={t('account.logout')} variant="secondary" onPress={() => void logout()} />
    </Screen>
  );
}
