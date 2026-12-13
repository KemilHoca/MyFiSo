export type MailLocale = 'tr' | 'en';

/** Parameters each template needs. Values must never contain library content. */
export interface MailTemplateParams {
  'email-verification': { link: string; expiresInHours: number };
  'account-exists': { loginLink: string; resetLink: string };
  'password-reset': { link: string; expiresInMinutes: number };
  'password-changed': { resetLink: string };
  'security-notice': { kind: SecurityNoticeKind; link: string };
}

/** Account security changes the user is told about by e-mail (PRD §5). */
export type SecurityNoticeKind =
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'recovery_codes_regenerated'
  | 'recovery_code_used'
  | 'mfa_reset_by_operator'
  | 'owner_role_granted';

export type MailTemplateId = keyof MailTemplateParams;

export interface MailJob<T extends MailTemplateId = MailTemplateId> {
  to: string;
  locale: MailLocale;
  template: T;
  params: MailTemplateParams[T];
}

export interface RenderedMail {
  subject: string;
  text: string;
  html: string;
}

export interface OutgoingMail extends RenderedMail {
  to: string;
}
