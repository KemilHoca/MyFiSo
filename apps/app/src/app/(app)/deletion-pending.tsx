import { useTranslation } from 'react-i18next';

import { api } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { useGuardedAction } from '@/auth/use-guarded-action';
import { Button, Message, Paragraph, Screen } from '@/ui/components';

/** Shown while a deletion request can still be cancelled; the API refuses everything else. */
export default function DeletionPendingScreen() {
  const { t, i18n } = useTranslation();
  const { state, reload, logout } = useAuth();
  const { errorText } = useErrorText();
  const { busy, error, run } = useGuardedAction();

  if (state.status !== 'signedIn' || !state.user.deletionScheduledFor) return null;
  const date = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(state.user.deletionScheduledFor));

  return (
    <Screen title={t('deletion.title')}>
      <Message tone="error">{t('deletion.scheduled', { date })}</Message>
      <Paragraph>{t('deletion.intro')}</Paragraph>
      {error ? <Message tone="error">{errorText(error)}</Message> : null}
      <Button
        label={t('deletion.cancel')}
        loading={busy}
        onPress={() =>
          void run(async () => {
            await api.cancelAccountDeletion();
            await reload();
          })
        }
      />
      <Button label={t('account.logout')} variant="secondary" onPress={() => void logout()} />
    </Screen>
  );
}
