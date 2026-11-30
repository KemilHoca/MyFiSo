import { LEGAL_DOCUMENTS } from '@myfiso/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, Message, Paragraph, Screen } from '@/ui/components';

/** DRAFT legal texts (Owner decision 2026-11-30); legal review is required before release. */
export default function LegalDocumentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { document } = useLocalSearchParams<{ document: string }>();
  const isPrivacy = document === 'privacy';
  const version = isPrivacy ? LEGAL_DOCUMENTS.privacy.version : LEGAL_DOCUMENTS.terms.version;

  return (
    <Screen title={isPrivacy ? t('legal.privacyTitle') : t('legal.termsTitle')}>
      <Message tone="error">{t('legal.draftBanner')}</Message>
      <Paragraph muted>{t('legal.version', { version })}</Paragraph>
      <Paragraph>{isPrivacy ? t('legal.privacyBody') : t('legal.termsBody')}</Paragraph>
      <Button
        label={t('forgot.back')}
        variant="secondary"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
    </Screen>
  );
}
