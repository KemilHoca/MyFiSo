import type { MailJob, MailLocale, MailTemplateId, RenderedMail } from '../mail.types.js';
import { renderLayout } from './layout.js';

const FOOTER: Record<MailLocale, string> = {
  tr: 'Bu e-posta MyFiSo hesabınızla ilgili olduğu için gönderildi. İşlemi siz yapmadıysanız bu e-postayı yok sayabilirsiniz.',
  en: 'You received this e-mail because of activity on your MyFiSo account. If this was not you, you can ignore it.',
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
};

export function renderMail<T extends MailTemplateId>(job: MailJob<T>): RenderedMail {
  const render = renderers[job.template] as (job: MailJob<T>) => RenderedMail;
  return render(job);
}
