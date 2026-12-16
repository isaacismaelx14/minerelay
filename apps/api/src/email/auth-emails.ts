import type { EmailMessage } from './email-sender';

type AuthEmailInput = {
  to: string;
  url: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildActionEmail(input: {
  to: string;
  url: string;
  subject: string;
  intro: string;
  action: string;
  footer: string;
}): EmailMessage {
  const href = escapeHtml(input.url);

  return {
    to: input.to,
    subject: input.subject,
    text: `${input.intro}\n\n${input.url}\n\n${input.footer}`,
    html: [
      '<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;color:#111">',
      `<p>${escapeHtml(input.intro)}</p>`,
      `<p><a href="${href}" style="display:inline-block;padding:10px 18px;background:#51c878;color:#0a0a0e;border-radius:6px;text-decoration:none;font-weight:600">${escapeHtml(input.action)}</a></p>`,
      `<p style="font-size:12px;color:#666">If the button does not work, open this link:<br>${href}</p>`,
      `<p style="font-size:12px;color:#666">${escapeHtml(input.footer)}</p>`,
      '</div>',
    ].join(''),
  };
}

export function buildVerificationEmail(input: AuthEmailInput): EmailMessage {
  return buildActionEmail({
    ...input,
    subject: 'Verify your MineRelay email',
    intro:
      'Confirm your email address to finish setting up your MineRelay account.',
    action: 'Verify email',
    footer:
      "If you didn't create a MineRelay account, you can ignore this email.",
  });
}

export function buildPasswordResetEmail(input: AuthEmailInput): EmailMessage {
  return buildActionEmail({
    ...input,
    subject: 'Reset your MineRelay password',
    intro: 'Someone requested a password reset for your MineRelay account.',
    action: 'Reset password',
    footer:
      "If you didn't request this, ignore this email. Your password stays the same.",
  });
}
