import type {
  MailJob,
  MailLocale,
  MailTemplateId,
  RenderedMail,
  SecurityNoticeKind,
} from '../mail.types.js';
import { renderLayout } from './layout.js';

const FOOTER: Record<MailLocale, string> = {
  tr: 'Bu e-posta MyFiSo hesabınızla ilgili olduğu için gönderildi. İşlemi siz yapmadıysanız bu e-postayı yok sayabilirsiniz.',
  en: 'You received this e-mail because of activity on your MyFiSo account. If this was not you, you can ignore it.',
};

const SECURITY_FOOTER: Record<MailLocale, string> = {
  tr: 'Bu bir güvenlik bildirimidir. MyFiSo sizden asla parolanızı e-postayla istemez.',
  en: 'This is a security notice. MyFiSo never asks for your password by e-mail.',
};

const NOT_YOU: Record<MailLocale, string> = {
  tr: 'Bu işlemi siz yapmadıysanız hemen parolanızı değiştirin ve bizimle iletişime geçin.',
  en: 'If this was not you, change your password immediately and contact us.',
};

const SECURITY_NOTICES: Record<
  SecurityNoticeKind,
  Record<MailLocale, { subject: string; body: string; action: string }>
> = {
  mfa_enabled: {
    tr: {
      subject: 'MyFiSo hesabınızda iki adımlı doğrulama açıldı',
      body: 'Hesabınızda iki adımlı doğrulama açıldı. Bundan sonra girişte authenticator uygulamanızdaki kod da istenecek. Kurtarma kodlarınızı güvenli bir yerde saklayın.',
      action: 'Güvenlik ayarlarını aç',
    },
    en: {
      subject: 'Two-step verification was turned on for your MyFiSo account',
      body: 'Two-step verification is now on. Signing in will also ask for the code from your authenticator app. Keep your recovery codes somewhere safe.',
      action: 'Open security settings',
    },
  },
  mfa_disabled: {
    tr: {
      subject: 'MyFiSo hesabınızda iki adımlı doğrulama kapatıldı',
      body: 'Hesabınızda iki adımlı doğrulama kapatıldı ve kurtarma kodlarınız silindi. Girişte artık yalnızca parolanız isteniyor.',
      action: 'Güvenlik ayarlarını aç',
    },
    en: {
      subject: 'Two-step verification was turned off for your MyFiSo account',
      body: 'Two-step verification was turned off and your recovery codes were deleted. Signing in now asks only for your password.',
      action: 'Open security settings',
    },
  },
  recovery_codes_regenerated: {
    tr: {
      subject: 'MyFiSo kurtarma kodlarınız yenilendi',
      body: 'Hesabınız için yeni kurtarma kodları oluşturuldu. Eski kodlar artık geçerli değil.',
      action: 'Güvenlik ayarlarını aç',
    },
    en: {
      subject: 'Your MyFiSo recovery codes were replaced',
      body: 'New recovery codes were created for your account. The old codes no longer work.',
      action: 'Open security settings',
    },
  },
  recovery_code_used: {
    tr: {
      subject: 'MyFiSo hesabınıza kurtarma koduyla giriş yapıldı',
      body: 'Hesabınıza bir kurtarma kodu kullanılarak giriş yapıldı. Kullanılan kod artık geçerli değil. Authenticator uygulamanıza erişemiyorsanız yeni kurtarma kodları oluşturmayı unutmayın.',
      action: 'Güvenlik ayarlarını aç',
    },
    en: {
      subject: 'A recovery code was used to sign in to your MyFiSo account',
      body: 'Someone signed in to your account with a recovery code. That code no longer works. If you have lost your authenticator app, create new recovery codes.',
      action: 'Open security settings',
    },
  },
  mfa_reset_by_operator: {
    tr: {
      subject: 'MyFiSo hesabınızın iki adımlı doğrulaması sunucudan sıfırlandı',
      body: 'Hesabınızın iki adımlı doğrulaması sunucu yöneticisi tarafından sıfırlandı ve tüm oturumlarınız kapatıldı. Bir sonraki girişte iki adımlı doğrulamayı yeniden kurmanız gerekecek.',
      action: 'Giriş yap',
    },
    en: {
      subject: 'Two-step verification for your MyFiSo account was reset on the server',
      body: 'The server operator reset two-step verification for your account and signed out all sessions. You will need to set it up again the next time you sign in.',
      action: 'Sign in',
    },
  },
  owner_role_granted: {
    tr: {
      subject: 'MyFiSo hesabınız artık Owner hesabı',
      body: 'Hesabınıza bu kurulumun Owner rolü verildi ve diğer oturumlarınız kapatıldı. Devam etmeden önce iki adımlı doğrulamayı kurmanız gerekiyor.',
      action: 'Güvenlik ayarlarını aç',
    },
    en: {
      subject: 'Your MyFiSo account is now the Owner account',
      body: 'Your account was given the Owner role of this installation and your other sessions were signed out. You must set up two-step verification before continuing.',
      action: 'Open security settings',
    },
  },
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

  'security-notice': ({ locale, params }) => {
    const notice = SECURITY_NOTICES[params.kind][locale];
    return renderLayout({
      subject: notice.subject,
      paragraphs: [notice.body, NOT_YOU[locale]],
      action: { label: notice.action, url: params.link },
      footer: SECURITY_FOOTER[locale],
    });
  },
};

export function renderMail<T extends MailTemplateId>(job: MailJob<T>): RenderedMail {
  const render = renderers[job.template] as (job: MailJob<T>) => RenderedMail;
  return render(job);
}
