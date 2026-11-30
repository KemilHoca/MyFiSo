import type { MailJob, MailLocale, MailTemplateId, RenderedMail } from '../mail.types.js';
import { renderLayout } from './layout.js';

const FOOTER: Record<MailLocale, string> = {
  tr: 'Bu e-posta MyFiSo hesabınızla ilgili olduğu için gönderildi. İşlemi siz yapmadıysanız bu e-postayı yok sayabilirsiniz.',
  en: 'You received this e-mail because of activity on your MyFiSo account. If this was not you, you can ignore it.',
};

const SECURITY_FOOTER: Record<MailLocale, string> = {
  tr: 'Bu bir güvenlik bildirimidir. MyFiSo sizden asla parolanızı e-postayla istemez.',
  en: 'This is a security notice. MyFiSo never asks for your password by e-mail.',
};

type Renderers = {
  [T in MailTemplateId]: (job: MailJob<T>) => RenderedMail;
};

const renderers: Renderers = {
  'email-verification': ({ locale, params }) =>
    locale === 'tr'
      ? renderLayout({
          subject: 'MyFiSo e-posta adresinizi doğrulayın',
          paragraphs: [
            'MyFiSo hesabınızı kullanmaya başlamak için e-posta adresinizi doğrulayın.',
            `Bu bağlantı ${String(params.expiresInHours)} saat geçerlidir ve yalnızca bir kez kullanılabilir.`,
          ],
          action: { label: 'E-postamı doğrula', url: params.link },
          footer: FOOTER.tr,
        })
      : renderLayout({
          subject: 'Verify your MyFiSo e-mail address',
          paragraphs: [
            'Verify your e-mail address to start using your MyFiSo account.',
            `This link is valid for ${String(params.expiresInHours)} hours and can be used once.`,
          ],
          action: { label: 'Verify my e-mail', url: params.link },
          footer: FOOTER.en,
        }),

  'account-exists': ({ locale, params }) =>
    locale === 'tr'
      ? renderLayout({
          subject: 'MyFiSo hesabınız zaten var',
          paragraphs: [
            'Bu e-posta adresiyle yeni bir MyFiSo hesabı açılmak istendi, ancak bu adrese bağlı bir hesabınız zaten var.',
            `Parolanızı hatırlıyorsanız giriş yapabilirsiniz. Hatırlamıyorsanız buradan sıfırlayabilirsiniz: ${params.resetLink}`,
          ],
          action: { label: 'Giriş yap', url: params.loginLink },
          footer: FOOTER.tr,
        })
      : renderLayout({
          subject: 'You already have a MyFiSo account',
          paragraphs: [
            'Someone tried to create a new MyFiSo account with this e-mail address, but an account already exists.',
            `If you remember your password you can sign in. Otherwise you can reset it here: ${params.resetLink}`,
          ],
          action: { label: 'Sign in', url: params.loginLink },
          footer: FOOTER.en,
        }),

  'password-reset': ({ locale, params }) =>
    locale === 'tr'
      ? renderLayout({
          subject: 'MyFiSo parola sıfırlama',
          paragraphs: [
            'MyFiSo parolanızı sıfırlamak için bir istek aldık.',
            `Bu bağlantı ${String(params.expiresInMinutes)} dakika geçerlidir ve yalnızca bir kez kullanılabilir. Parola sıfırlandığında tüm cihazlardaki oturumlar kapatılır.`,
          ],
          action: { label: 'Parolamı sıfırla', url: params.link },
          footer: FOOTER.tr,
        })
      : renderLayout({
          subject: 'Reset your MyFiSo password',
          paragraphs: [
            'We received a request to reset your MyFiSo password.',
            `This link is valid for ${String(params.expiresInMinutes)} minutes and can be used once. Resetting your password signs you out on all devices.`,
          ],
          action: { label: 'Reset my password', url: params.link },
          footer: FOOTER.en,
        }),

  'password-changed': ({ locale, params }) =>
    locale === 'tr'
      ? renderLayout({
          subject: 'MyFiSo parolanız değiştirildi',
          paragraphs: [
            'MyFiSo hesabınızın parolası değiştirildi ve tüm cihazlardaki oturumlar kapatıldı.',
            'Bu işlemi siz yapmadıysanız hemen parolanızı sıfırlayın.',
          ],
          action: { label: 'Parolamı sıfırla', url: params.resetLink },
          footer: SECURITY_FOOTER.tr,
        })
      : renderLayout({
          subject: 'Your MyFiSo password was changed',
          paragraphs: [
            'The password of your MyFiSo account was changed and all sessions were signed out.',
            'If this was not you, reset your password immediately.',
          ],
          action: { label: 'Reset my password', url: params.resetLink },
          footer: SECURITY_FOOTER.en,
        }),
};

export function renderMail<T extends MailTemplateId>(job: MailJob<T>): RenderedMail {
  const render = renderers[job.template] as (job: MailJob<T>) => RenderedMail;
  return render(job);
}
