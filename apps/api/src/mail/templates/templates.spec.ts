import { describe, expect, it } from 'vitest';
import { renderMail } from './index.js';
import { escapeHtml } from './layout.js';

const link = 'http://localhost:8081/verify-email?token=abc';

describe('mail templates', () => {
  it('renders the verification e-mail in Turkish and English with the link', () => {
    const tr = renderMail({
      to: 'a@example.com',
      locale: 'tr',
      template: 'email-verification',
      params: { link, expiresInHours: 24 },
    });
    const en = renderMail({
      to: 'a@example.com',
      locale: 'en',
      template: 'email-verification',
      params: { link, expiresInHours: 24 },
    });
    expect(tr.subject).toContain('doğrulayın');
    expect(en.subject).toContain('Verify');
    for (const mail of [tr, en]) {
      expect(mail.text).toContain(link);
      expect(mail.html).toContain(escapeHtml(link));
      expect(mail.text).toContain('24');
    }
  });

  it('fills the time and detail of security notices in both languages', () => {
    for (const locale of ['tr', 'en'] as const) {
      const mail = renderMail({
        to: 'a@example.com',
        locale,
        template: 'security-notice',
        params: {
          kind: 'new_sign_in',
          link: 'http://localhost:8081/security',
          at: '2026-12-14T09:30:00.000Z',
          detail: 'Pixel <9>',
        },
      });
      expect(mail.text).toContain('Pixel <9>');
      expect(mail.text).toContain('2026');
      expect(mail.text).toContain('09:30');
      expect(mail.text).not.toMatch(/\{(at|detail)\}/);
      expect(mail.html).toContain('Pixel &lt;9&gt;');
    }
  });

  it('escapes HTML in interpolated values', () => {
    const mail = renderMail({
      to: 'a@example.com',
      locale: 'en',
      template: 'email-verification',
      params: { link: 'https://x.test/"><img src=x onerror=alert(1)>', expiresInHours: 1 },
    });
    expect(mail.html).not.toContain('<img');
    expect(mail.html).toContain('&lt;img');
  });
});
