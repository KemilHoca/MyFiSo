import type { RenderedMail } from '../mail.types.js';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

interface LayoutInput {
  subject: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  footer: string;
}

/** Minimal, dependency-free layout. Every interpolated value is escaped. */
export function renderLayout({ subject, paragraphs, action, footer }: LayoutInput): RenderedMail {
  const text = [...paragraphs, ...(action ? [`${action.label}: ${action.url}`] : []), footer].join(
    '\n\n',
  );

  const body = [
    ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
    ...(action
      ? [
          `<p><a href="${escapeHtml(action.url)}" style="background:#252D32;color:#ffffff;padding:10px 16px;border-radius:6px;text-decoration:none">${escapeHtml(action.label)}</a></p>`,
          `<p style="font-size:12px;color:#555">${escapeHtml(action.url)}</p>`,
        ]
      : []),
    `<hr><p style="font-size:12px;color:#555">${escapeHtml(footer)}</p>`,
  ].join('\n');

  const html = `<!doctype html><html><body style="font-family:sans-serif;line-height:1.5;color:#111">${body}</body></html>`;
  return { subject, text, html };
}
