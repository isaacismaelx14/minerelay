import type { EmailMessage, EmailSender } from './email-sender';

/** Development fallback: prints emails (including their links) to stdout. */
export class ConsoleEmailSender implements EmailSender {
  readonly kind = 'console';

  send(message: EmailMessage): Promise<void> {
    console.info('[email] not sent (console sender)', {
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
    return Promise.resolve();
  }
}
