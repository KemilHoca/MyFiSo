import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/api/client';
import { ApiRequestError } from '@/api/errors';
import { Button, Paragraph, TextField } from '@/ui/components';

type Action = () => Promise<void>;

/**
 * Runs screen actions with shared busy/error state. `runWithReauth` asks for the password
 * when the API answers `REAUTH_REQUIRED` (last check older than 10 minutes) and then
 * retries the action once. Render `reauthPrompt` where the question should appear.
 */
export function useGuardedAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [pending, setPending] = useState<Action | null>(null);

  const run = useCallback(async (action: Action) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  }, []);

  const runWithReauth = useCallback(
    (action: Action) =>
      run(async () => {
        try {
          await action();
        } catch (caught) {
          if (caught instanceof ApiRequestError && caught.code === 'REAUTH_REQUIRED') {
            setPending(() => action);
            return;
          }
          throw caught;
        }
      }),
    [run],
  );

  const reauthPrompt = pending ? (
    <ReauthPrompt
      busy={busy}
      onCancel={() => setPending(null)}
      onConfirm={(password) =>
        void run(async () => {
          await api.reauthenticate({ method: 'password', password });
          setPending(null);
          await pending();
        })
      }
    />
  ) : null;

  return {
    busy,
    error,
    setError,
    run,
    runWithReauth,
    reauthPrompt,
    reauthPending: pending !== null,
  };
}

function ReauthPrompt({
  busy,
  onConfirm,
  onCancel,
}: {
  busy: boolean;
  onConfirm: (password: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  return (
    <>
      <Paragraph>{t('security.reauthIntro')}</Paragraph>
      <TextField
        label={t('fields.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        autoFocus
      />
      <Button
        label={t('security.reauthSubmit')}
        loading={busy}
        onPress={() => onConfirm(password)}
      />
      <Button label={t('security.cancel')} variant="secondary" onPress={onCancel} />
    </>
  );
}
