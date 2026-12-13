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

interface NoticeText {
  subject: string;
  /** May contain `{at}` and `{detail}`, filled from the job parameters. */
  body: string;
  action: string;
}

/** Notices about something the user can no longer undo or act on skip the "not you" line. */
const WITHOUT_NOT_YOU: ReadonlySet<SecurityNoticeKind> = new Set([
  'deletion_cancelled',
  'account_deleted',
]);

const SECURITY_NOTICES: Record<SecurityNoticeKind, Record<MailLocale, NoticeText>> = {
  new_sign_in: {
    tr: {
      subject: 'MyFiSo hesabınıza yeni bir cihazdan giriş yapıldı',
      body: 'Hesabınıza daha önce görmediğimiz bir cihaz veya tarayıcıdan giriş yapıldı: {detail}. Zaman: {at}. Bu sizseniz bir şey yapmanız gerekmiyor.',
      action: 'Oturumları gözden geçir',
    },
    en: {
      subject: 'New sign-in to your MyFiSo account',
      body: 'Your account was signed in from a device or browser we have not seen before: {detail}. Time: {at}. If this was you, there is nothing to do.',
      action: 'Review sessions',
    },
  },
  password_changed: {
    tr: {
      subject: 'MyFiSo parolanız değiştirildi',
      body: 'Hesabınızın parolası güvenlik ayarlarından değiştirildi ve diğer cihazlardaki oturumlar kapatıldı.',
      action: 'Parolamı sıfırla',
    },
    en: {
      subject: 'Your MyFiSo password was changed',
      body: 'The password of your account was changed in the security settings and sessions on other devices were signed out.',
      action: 'Reset my password',
    },
  },
  email_change_requested: {
    tr: {
      subject: 'MyFiSo e-posta adresinizi değiştirme isteği',
      body: 'Hesabınızın e-posta adresini {detail} olarak değiştirmek için bir istek yapıldı. Değişiklik, yeni adrese gönderilen bağlantı açılınca tamamlanır.',
      action: 'Güvenlik ayarlarını aç',
    },
    en: {
      subject: 'Request to change your MyFiSo e-mail address',
      body: 'Someone asked to change the e-mail address of your account to {detail}. The change is completed when the link sent to the new address is opened.',
      action: 'Open security settings',
    },
  },
  email_changed: {
    tr: {
      subject: 'MyFiSo e-posta adresiniz değiştirildi',
      body: 'Hesabınızın e-posta adresi değiştirildi. Bu adres artık hesaba bağlı değil; bu adrese gönderilmiş parola sıfırlama bağlantıları geçersiz.',
      action: 'Giriş yap',
    },
    en: {
      subject: 'Your MyFiSo e-mail address was changed',
      body: 'The e-mail address of your account was changed. This address is no longer linked to the account, and password reset links sent to it no longer work.',
      action: 'Sign in',
    },
  },
  account_deactivated: {
    tr: {
      subject: 'MyFiSo hesabınız geçici olarak kapatıldı',
      body: 'Hesabınız geçici olarak kapatıldı ve tüm oturumlarınız sonlandırıldı. Tekrar giriş yaptığınızda hesabınız yeniden açılır.',
      action: 'Giriş yap',
    },
    en: {
      subject: 'Your MyFiSo account was closed temporarily',
      body: 'Your account was closed temporarily and all sessions were signed out. Signing in again reopens it.',
      action: 'Sign in',
    },
  },
  account_reactivated: {
    tr: {
      subject: 'MyFiSo hesabınız yeniden açıldı',
      body: 'Geçici olarak kapatılan hesabınıza giriş yapıldığı için hesabınız yeniden açıldı.',
      action: 'Oturumları gözden geçir',
    },
    en: {
      subject: 'Your MyFiSo account was reopened',
      body: 'Your temporarily closed account was reopened because someone signed in to it.',
      action: 'Review sessions',
    },
  },
  deletion_requested: {
    tr: {
      subject: 'MyFiSo hesabınız silinecek',
      body: 'Hesabınızın kalıcı olarak silinmesi istendi ve diğer oturumlarınız kapatıldı. Hesabınız ve verileriniz {at} tarihinde kalıcı olarak silinecek. O zamana kadar giriş yapıp silme talebini iptal edebilirsiniz.',
      action: 'Giriş yap ve iptal et',
    },
    en: {
      subject: 'Your MyFiSo account will be deleted',
      body: 'Permanent deletion of your account was requested and your other sessions were signed out. Your account and data will be deleted permanently on {at}. Until then you can sign in and cancel the request.',
      action: 'Sign in to cancel',
    },
  },
  deletion_cancelled: {
    tr: {
      subject: 'MyFiSo hesap silme talebi iptal edildi',
      body: 'Hesabınızın silinme talebi iptal edildi. Hesabınız kullanılmaya devam ediyor.',
      action: 'MyFiSo’yu aç',
    },
    en: {
      subject: 'MyFiSo account deletion cancelled',
      body: 'The deletion request for your account was cancelled. Your account stays active.',
      action: 'Open MyFiSo',
    },
  },
  account_deleted: {
    tr: {
      subject: 'MyFiSo hesabınız silindi',
      body: 'MyFiSo hesabınız ve hesaba bağlı veriler kalıcı olarak silindi. Bu adrese hesapla ilgili başka e-posta gönderilmeyecek.',
      action: 'MyFiSo’yu aç',
    },
    en: {
      subject: 'Your MyFiSo account was deleted',
      body: 'Your MyFiSo account and its data were deleted permanently. No further account e-mails will be sent to this address.',
      action: 'Open MyFiSo',
    },
  },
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

  'email-change': ({ locale, params }) =>
    locale === 'tr'
      ? renderLayout({
          subject: 'MyFiSo yeni e-posta adresinizi onaylayın',
          paragraphs: [
            'Bu adresi MyFiSo hesabınızın yeni e-posta adresi yapmak için bağlantıyı açın. Onaylayana kadar hesabınız eski adresi kullanmaya devam eder.',
            `Bu bağlantı ${String(params.expiresInHours)} saat geçerlidir ve yalnızca bir kez kullanılabilir.`,
          ],
          action: { label: 'Yeni adresi onayla', url: params.link },
          footer: FOOTER.tr,
        })
      : renderLayout({
          subject: 'Confirm your new MyFiSo e-mail address',
          paragraphs: [
            'Open the link to make this the new e-mail address of your MyFiSo account. Until you confirm, the account keeps using the old address.',
            `This link is valid for ${String(params.expiresInHours)} hours and can be used once.`,
          ],
          action: { label: 'Confirm new address', url: params.link },
          footer: FOOTER.en,
        }),

  'security-notice': ({ locale, params }) => {
    const notice = SECURITY_NOTICES[params.kind][locale];
    const body = notice.body
      .replace('{at}', params.at ? formatTime(params.at, locale) : '')
      .replace('{detail}', params.detail ?? '');
    return renderLayout({
      subject: notice.subject,
      paragraphs: WITHOUT_NOT_YOU.has(params.kind) ? [body] : [body, NOT_YOU[locale]],
      action: { label: notice.action, url: params.link },
      footer: SECURITY_FOOTER[locale],
    });
  },
};

/** Dates in e-mails are shown in UTC so the text is the same wherever it is read. */
function formatTime(iso: string, locale: MailLocale): string {
  const formatted = new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-GB', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(iso));
  return `${formatted} (UTC)`;
}

export function renderMail<T extends MailTemplateId>(job: MailJob<T>): RenderedMail {
  const render = renderers[job.template] as (job: MailJob<T>) => RenderedMail;
  return render(job);
}
