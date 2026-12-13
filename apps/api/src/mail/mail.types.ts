export type MailLocale = 'tr' | 'en';

/** Parameters each template needs. Values must never contain library content. */
export interface MailTemplateParams {
  'email-verification': { link: string; expiresInHours: number };
  'account-exists': { loginLink: string; resetLink: string };
  'password-reset': { link: string; expiresInMinutes: number };
  'password-changed': { resetLink: string };
  /** Sent to the new address of an e-mail change. */
  'email-change': { link: string; expiresInHours: number };
  'security-notice': {
    kind: SecurityNoticeKind;
    link: string;
    /** ISO time shown in the text (sign-in time, deletion date). */
    at?: string;
    /** Short context shown in the text (device, new address). Escaped like everything else. */
    detail?: string;
  };
}

/** Account security changes the user is told about by e-mail (PRD §5). */
export type SecurityNoticeKind =
  | 'mfa_enabled'
  | 'mfa_disabled'
  | 'recovery_codes_regenerated'
  | 'recovery_code_used'
  | 'mfa_reset_by_operator'
  | 'owner_role_granted'
  | 'new_sign_in'
  | 'password_changed'
  | 'email_change_requested'
  | 'email_changed'
  | 'account_deactivated'
  | 'account_reactivated'
  | 'deletion_requested'
  | 'deletion_cancelled'
  | 'account_deleted';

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
