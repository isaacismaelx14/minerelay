export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export interface EmailSender {
  readonly kind: 'resend' | 'console';
  send(message: EmailMessage): Promise<void>;
}
