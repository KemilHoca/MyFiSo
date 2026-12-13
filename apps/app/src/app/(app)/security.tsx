import type { MfaSetupResponse } from '@myfiso/domain';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { api } from '@/api/client';
import { ApiRequestError } from '@/api/errors';
import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { radius, spacing, typography } from '@/theme/tokens';
import { useThemeColors } from '@/theme/use-theme-colors';
import { Button, Message, Paragraph, Screen, TextField, TextLink } from '@/ui/components';
import { QrCode } from '@/ui/qr-code';

type Phase =
  | { name: 'idle' }
  | { name: 'reauth'; retry: () => Promise<void> }
  | { name: 'setup'; setup: MfaSetupResponse }
  | { name: 'codes'; codes: string[] };

export default function SecurityScreen() {
  const { t } = useTranslation();
  const { state, reload, logout } = useAuth();
  const { errorText } = useErrorText();
  const palette = useThemeColors();
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [ownerCode, setOwnerCode] = useState('');
  const [showOwner, setShowOwner] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  if (state.status !== 'signedIn') return null;
  const { user } = state;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  /** Critical actions ask for the password again when the last check is older than 10 min. */
  const withReauth = (action: () => Promise<void>) =>
    run(async () => {
      try {
        await action();
      } catch (caught) {
        if (caught instanceof ApiRequestError && caught.code === 'REAUTH_REQUIRED') {
          setPassword('');
          setPhase({ name: 'reauth', retry: action });
          return;
        }
        throw caught;
      }
    });

  const startSetup = () =>
    withReauth(async () => {
      const setup = await api.startMfaSetup();
      setCode('');
      setPhase({ name: 'setup', setup });
    });

  const regenerate = () =>
    withReauth(async () => {
      const { recoveryCodes } = await api.regenerateRecoveryCodes();
      setPhase({ name: 'codes', codes: recoveryCodes });
    });

  const disable = () =>
    withReauth(async () => {
      await api.disableMfa();
      await reload();
      setPhase({ name: 'idle' });
      setNotice(t('security.disabled'));
    });

  const body = () => {
    switch (phase.name) {
      case 'reauth':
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
              onPress={() =>
                void run(async () => {
                  await api.reauthenticate({ method: 'password', password });
                  setPassword('');
                  setPhase({ name: 'idle' });
                  await phase.retry();
                })
              }
            />
            <Button
              label={t('security.cancel')}
              variant="secondary"
              onPress={() => setPhase({ name: 'idle' })}
            />
          </>
        );

      case 'setup':
        return (
          <>
            <Paragraph>{t('security.setupStep1')}</Paragraph>
            <QrCode value={phase.setup.otpauthUri} size={220} label={t('security.qrLabel')} />
            {Platform.OS === 'web' ? null : (
              <Button
                label={t('security.openAuthenticator')}
                variant="secondary"
                onPress={() => void Linking.openURL(phase.setup.otpauthUri).catch(() => undefined)}
              />
            )}
            <Paragraph muted>{t('security.manualKey')}</Paragraph>
            <Text selectable style={[styles.mono, { color: palette.text }]}>
              {phase.setup.secret.replace(/(.{4})/g, '$1 ').trim()}
            </Text>
            <Paragraph>{t('security.setupStep2')}</Paragraph>
            <TextField
              label={t('mfa.code')}
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              inputMode="numeric"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={7}
            />
            <Button
              label={t('security.confirm')}
              loading={busy}
              onPress={() =>
                void run(async () => {
                  const { recoveryCodes } = await api.confirmMfaSetup({ code });
                  setPhase({ name: 'codes', codes: recoveryCodes });
                })
              }
            />
            <Button
              label={t('security.cancel')}
              variant="secondary"
              onPress={() => setPhase({ name: 'idle' })}
            />
          </>
        );

      case 'codes':
        return (
          <>
            <Message tone="info">{t('security.codesIntro')}</Message>
            <View
              style={[
                styles.codes,
                { borderColor: palette.border, backgroundColor: palette.surface },
              ]}
            >
              {phase.codes.map((recoveryCode) => (
                <Text key={recoveryCode} selectable style={[styles.mono, { color: palette.text }]}>
                  {recoveryCode}
                </Text>
              ))}
            </View>
            <Button
              label={t('security.codesSaved')}
              onPress={() =>
                void run(async () => {
                  await reload();
                  setPhase({ name: 'idle' });
                })
              }
            />
          </>
        );

      case 'idle':
        return (
          <>
            <Paragraph>
              {user.mfaEnabled
                ? t('security.statusOn', { count: user.recoveryCodesRemaining })
                : t('security.statusOff')}
            </Paragraph>
            {user.mfaEnabled ? (
              <>
                <Button
                  label={t('security.regenerate')}
                  variant="secondary"
                  loading={busy}
                  onPress={() => void regenerate()}
                />
                {user.role === 'user' ? (
                  <Button
                    label={t('security.disable')}
                    variant="secondary"
                    loading={busy}
                    onPress={() => void disable()}
                  />
                ) : (
                  <Paragraph muted>{t('security.requiredForRole')}</Paragraph>
                )}
              </>
            ) : (
              <Button
                label={t('security.enable')}
                loading={busy}
                onPress={() => void startSetup()}
              />
            )}
          </>
        );
    }
  };

  return (
    <Screen title={t('security.title')}>
      {user.mfaSetupRequired ? <Message tone="info">{t('security.setupRequired')}</Message> : null}
      {notice ? <Message tone="info">{notice}</Message> : null}
      {error ? <Message tone="error">{errorText(error)}</Message> : null}
      {body()}

      {phase.name === 'idle' && user.role === 'user' ? (
        showOwner ? (
          <>
            <Paragraph muted>{t('security.ownerIntro')}</Paragraph>
            <TextField
              label={t('security.ownerCode')}
              value={ownerCode}
              onChangeText={setOwnerCode}
              autoCapitalize="characters"
              autoComplete="off"
            />
            <Button
              label={t('security.ownerSubmit')}
              variant="secondary"
              loading={busy}
              onPress={() =>
                void run(async () => {
                  try {
                    await api.claimOwner({ code: ownerCode });
                  } catch (caught) {
                    if (caught instanceof ApiRequestError && caught.code === 'TOKEN_INVALID') {
                      setNotice(t('security.ownerInvalid'));
                      return;
                    }
                    throw caught;
                  }
                  setOwnerCode('');
                  setShowOwner(false);
                  await reload();
                })
              }
            />
          </>
        ) : (
          <Button
            label={t('security.ownerToggle')}
            variant="secondary"
            onPress={() => setShowOwner(true)}
          />
        )
      ) : null}

      {user.mfaSetupRequired ? (
        <Button label={t('account.logout')} variant="secondary" onPress={() => void logout()} />
      ) : (
        <TextLink href="/home" label={t('security.back')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mono: {
    ...typography.body,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1,
    textAlign: 'center',
  },
  codes: {
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: spacing.md,
    gap: spacing.xs,
  },
});
