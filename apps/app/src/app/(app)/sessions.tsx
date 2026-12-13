import { describeDevice, type SessionInfo } from '@myfiso/domain';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { api } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { useErrorText } from '@/auth/error-text';
import { useGuardedAction } from '@/auth/use-guarded-action';
import { radius, spacing, typography } from '@/theme/tokens';
import { useThemeColors } from '@/theme/use-theme-colors';
import { Button, Message, Paragraph, Screen, TextLink } from '@/ui/components';

/** Active sessions with device and last activity; end one or all others (PRD §5). */
export default function SessionsScreen() {
  const { t, i18n } = useTranslation();
  const palette = useThemeColors();
  const { signedOutByServer } = useAuth();
  const { errorText } = useErrorText();
  const { busy, error, run } = useGuardedAction();
  const [sessions, setSessions] = useState<SessionInfo[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setSessions((await api.sessions()).sessions);
  }, []);

  useEffect(() => {
    void run(load);
  }, [run, load]);

  const formatTime = (iso: string) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(iso),
    );

  const end = (session: SessionInfo) =>
    run(async () => {
      setNotice(null);
      await api.revokeSession(session.id, session.current);
      if (session.current) {
        signedOutByServer();
        return;
      }
      await load();
    });

  const endOthers = () =>
    run(async () => {
      const { revoked } = await api.revokeOtherSessions();
      setNotice(t('sessions.othersEnded', { count: revoked }));
      await load();
    });

  return (
    <Screen title={t('sessions.title')}>
      <Paragraph muted>{t('sessions.intro')}</Paragraph>
      {notice ? <Message tone="info">{notice}</Message> : null}
      {error ? <Message tone="error">{errorText(error)}</Message> : null}
      {sessions === null && busy ? <ActivityIndicator color={palette.accent} /> : null}

      {sessions?.map((session) => (
        <View
          key={session.id}
          style={[styles.card, { borderColor: palette.border, backgroundColor: palette.surface }]}
        >
          <Text style={[styles.name, { color: palette.text }]}>
            {describeDevice(session.deviceName, session.userAgent)}
            {session.current ? ` — ${t('sessions.thisDevice')}` : ''}
          </Text>
          <Text style={[styles.detail, { color: palette.textSecondary }]}>
            {t(session.client === 'web' ? 'sessions.web' : 'sessions.app')} ·{' '}
            {t('sessions.lastSeen', { time: formatTime(session.lastSeenAt) })}
          </Text>
          <Text style={[styles.detail, { color: palette.textSecondary }]}>
            {t('sessions.signedIn', { time: formatTime(session.createdAt) })}
          </Text>
          <Button
            label={session.current ? t('sessions.endCurrent') : t('sessions.end')}
            variant="secondary"
            loading={busy}
            onPress={() => void end(session)}
          />
        </View>
      ))}

      {sessions && sessions.length > 1 ? (
        <Button label={t('sessions.endOthers')} loading={busy} onPress={() => void endOthers()} />
      ) : null}
      <TextLink href="/home" label={t('security.back')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.sm, padding: spacing.md, gap: spacing.xs },
  name: { ...typography.body, fontWeight: '600' },
  detail: { ...typography.caption },
});
