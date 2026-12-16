import { ConsoleEmailSender } from './console-email-sender';
import type { EmailSender } from './email-sender';
import { ResendEmailSender } from './resend-email-sender';

type EmailEnv = Partial<
  Record<'RESEND_API_KEY' | 'EMAIL_FROM' | 'NODE_ENV', string | undefined>
>;

export function createEmailSenderFromEnv(env: EmailEnv): EmailSender {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();

  if (apiKey && from) {
    return new ResendEmailSender({ apiKey, from });
  }

  if (env.NODE_ENV === 'production' || apiKey || from) {
    console.warn(
      '[email] RESEND_API_KEY and EMAIL_FROM must both be set to deliver email. ' +
        'Falling back to console output: users cannot verify accounts or reset passwords.',
    );
  }

  return new ConsoleEmailSender();
}
