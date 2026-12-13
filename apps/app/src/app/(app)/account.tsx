import { ACCOUNT_DELETION_GRACE_DAYS } from '@myfiso/domain';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/api/client';
import { ApiRequestError } from '@/api/errors';
import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { useGuardedAction } from '@/auth/use-guarded-action';
import { Button, Message, Paragraph, Screen, TextField, TextLink } from '@/ui/components';

type Confirming = 'deactivate' | 'delete' | null;

/** E-mail and password changes, temporary closing and permanent deletion (PRD §5). */
export default function AccountScreen() {
  const { t } = useTranslation();
  const { state, reload, signedOutByServer } = useAuth();
  const { errorText, fieldText } = useErrorText();
  const { busy, error, runWithReauth, reauthPrompt, reauthPending } = useGuardedAction();
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<Confirming>(null);

  if (state.status !== 'signedIn') return null;
  const { user } = state;
  const isOwner = user.role === 'owner';
  const hasFieldErrors = error instanceof ApiRequestError && Object.keys(error.fields).length > 0;

  const act = (action: () => Promise<void>) => {
    setNotice(null);
    void runWithReauth(action);
  };

  return (
    <Screen title={t('accountSettings.title')}>
      {notice ? <Message tone="info">{notice}</Message> : null}
      {error && !hasFieldErrors ? <Message tone="error">{errorText(error)}</Message> : null}

      {reauthPending ? (
        reauthPrompt
      ) : (
        <>
          <Paragraph>{t('accountSettings.emailTitle')}</Paragraph>
          <Paragraph muted>{t('accountSettings.emailCurrent', { email: user.email })}</Paragraph>
          <TextField
            label={t('accountSettings.newEmail')}
            value={newEmail}
            onChangeText={setNewEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            error={fieldText(error, 'newEmail')}
          />
          <Button
            label={t('accountSettings.emailSubmit')}
            variant="secondary"
            loading={busy}
            onPress={() =>
              act(async () => {
                await api.changeEmail({ newEmail });
                setNewEmail('');
                setNotice(t('accountSettings.emailSent'));
              })
            }
          />

          <Paragraph>{t('accountSettings.passwordTitle')}</Paragraph>
          <TextField
            label={t('fields.newPassword')}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={fieldText(error, 'newPassword') ?? fieldText(error, 'password')}
          />
          <Paragraph muted>{t('fields.passwordHint')}</Paragraph>
          <Button
            label={t('accountSettings.passwordSubmit')}
            variant="secondary"
            loading={busy}
            onPress={() =>
              act(async () => {
                await api.changePassword({ newPassword });
                setNewPassword('');
                setNotice(t('accountSettings.passwordChanged'));
              })
            }
          />

          {isOwner ? (
            <Paragraph muted>{t('accountSettings.ownerProtected')}</Paragraph>
          ) : (
            <>
              <Paragraph>{t('accountSettings.deactivateTitle')}</Paragraph>
              <Paragraph muted>{t('accountSettings.deactivateIntro')}</Paragraph>
              {confirming === 'deactivate' ? (
                <>
                  <Message tone="error">{t('accountSettings.deactivateConfirm')}</Message>
                  <Button
                    label={t('accountSettings.deactivateYes')}
                    loading={busy}
                    onPress={() =>
                      act(async () => {
                        await api.deactivateAccount();
                        signedOutByServer();
                      })
                    }
                  />
                  <Button
                    label={t('security.cancel')}
                    variant="secondary"
                    onPress={() => setConfirming(null)}
                  />
                </>
              ) : (
                <Button
                  label={t('accountSettings.deactivate')}
                  variant="secondary"
                  onPress={() => setConfirming('deactivate')}
                />
              )}

              <Paragraph>{t('accountSettings.deleteTitle')}</Paragraph>
              <Paragraph muted>
                {t('accountSettings.deleteIntro', { days: ACCOUNT_DELETION_GRACE_DAYS })}
              </Paragraph>
              {confirming === 'delete' ? (
                <>
                  <Message tone="error">
                    {t('accountSettings.deleteConfirm', { days: ACCOUNT_DELETION_GRACE_DAYS })}
                  </Message>
                  <Button
                    label={t('accountSettings.deleteYes')}
                    loading={busy}
                    onPress={() =>
                      act(async () => {
                        await api.requestAccountDeletion();
                        await reload();
                      })
                    }
                  />
                  <Button
                    label={t('security.cancel')}
                    variant="secondary"
                    onPress={() => setConfirming(null)}
                  />
                </>
              ) : (
                <Button
                  label={t('accountSettings.delete')}
                  variant="secondary"
                  onPress={() => setConfirming('delete')}
                />
              )}
            </>
          )}

          <TextLink href="/home" label={t('security.back')} />
        </>
      )}
    </Screen>
  );
}
