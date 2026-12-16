import type { EmailMessage, EmailSender } from './email-sender';

const RESEND_EMAILS_ENDPOINT = 'https://api.resend.com/emails';

type ResendEmailSenderOptions = {
  apiKey: string;
  from: string;
  fetchImpl?: typeof fetch;
};

/** Uses Resend's HTTP API: outbound SMTP is blocked on non-Pro Railway plans. */
export class ResendEmailSender implements EmailSender {
  readonly kind = 'resend';
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: ResendEmailSenderOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async send(message: EmailMessage): Promise<void> {
    const response = await this.fetchImpl(RESEND_EMAILS_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.options.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.options.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(
        `Resend request failed (${response.status}): ${detail.slice(0, 500)}`,
      );
    }
  }
}
