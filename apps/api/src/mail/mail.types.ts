export type MailLocale = 'tr' | 'en';

/** Parameters each template needs. Values must never contain library content. */
export interface MailTemplateParams {
  'email-verification': { link: string; expiresInHours: number };
  'account-exists': { loginLink: string; resetLink: string };
  'password-reset': { link: string; expiresInMinutes: number };
  'password-changed': { resetLink: string };
}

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
