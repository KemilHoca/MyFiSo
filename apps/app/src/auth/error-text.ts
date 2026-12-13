import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiRequestError, type ClientErrorCode } from '@/api/errors';

/** Translates API errors into user-facing text. Never shows raw server messages. */
export function useErrorText() {
  const { t } = useTranslation();

  const codeText = useCallback(
    (code: ClientErrorCode | string): string => {
      switch (code) {
        case 'NETWORK_ERROR':
          return t('errors.network');
        case 'INVALID_CREDENTIALS':
          return t('errors.invalidCredentials');
        case 'ACCOUNT_LOCKED':
          return t('errors.accountLocked');
        case 'RATE_LIMITED':
          return t('errors.rateLimited');
        case 'TOKEN_INVALID':
          return t('errors.tokenInvalid');
        case 'PASSWORD_TOO_SHORT':
          return t('errors.passwordTooShort');
        case 'PASSWORD_TOO_LONG':
          return t('errors.passwordTooLong');
        case 'PASSWORD_TOO_COMMON':
          return t('errors.passwordTooCommon');
        case 'UNAUTHENTICATED':
          return t('errors.unauthenticated');
        case 'VALIDATION_FAILED':
          return t('errors.validation');
        case 'MFA_CODE_INVALID':
          return t('errors.mfaCodeInvalid');
        case 'MFA_REQUIRED_FOR_ROLE':
          return t('errors.mfaRequiredForRole');
        case 'MFA_SETUP_REQUIRED':
          return t('security.setupRequired');
        case 'EMAIL_NOT_VERIFIED':
          return t('errors.emailNotVerified');
        case 'REAUTH_REQUIRED':
          return t('security.reauthIntro');
        case 'USERNAME_INVALID':
          return t('errors.usernameInvalid');
        case 'USERNAME_RESERVED':
          return t('errors.usernameReserved');
        case 'USERNAME_TAKEN':
          return t('errors.usernameTaken');
        case 'TEXT_TOO_LONG':
          return t('errors.textTooLong');
        case 'URL_INVALID':
          return t('errors.urlInvalid');
        case 'EMAIL_UNCHANGED':
          return t('errors.emailUnchanged');
        case 'ACCOUNT_DELETION_PENDING':
          return t('errors.deletionPending');
        case 'OWNER_ACCOUNT_PROTECTED':
          return t('accountSettings.ownerProtected');
        case 'NOT_FOUND':
          return t('errors.notFound');
        default:
          return t('errors.generic');
      }
    },
    [t],
  );

  const errorText = useCallback(
    (error: unknown): string =>
      error instanceof ApiRequestError ? codeText(error.code) : t('errors.generic'),
    [codeText, t],
  );

  const fieldText = useCallback(
    (error: unknown, field: string): string | undefined => {
      if (!(error instanceof ApiRequestError)) return undefined;
      const code = error.fields[field];
      if (!code) return undefined;
      return code === 'invalid_format' ? t('errors.invalidEmail') : codeText(code);
    },
    [codeText, t],
  );

  return { errorText, fieldText };
}
