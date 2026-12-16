import { buildPasswordResetEmail, buildVerificationEmail } from './auth-emails';
import { createEmailSenderFromEnv } from './create-email-sender';
import { ResendEmailSender } from './resend-email-sender';

const message = {
  to: 'player@example.com',
  subject: 'Hello',
  html: '<p>Hi</p>',
  text: 'Hi',
};

function okResponse(): Response {
  return new Response(JSON.stringify({ id: 'email-1' }), { status: 200 });
}

describe('ResendEmailSender', () => {
  it('posts the message to the Resend emails endpoint', async () => {
    const fetchMock = jest.fn().mockResolvedValue(okResponse());
    const sender = new ResendEmailSender({
      apiKey: 're_test',
      from: 'MineRelay <no-reply@minerelay.test>',
      fetchImpl: fetchMock,
    });

    await sender.send(message);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer re_test',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'MineRelay <no-reply@minerelay.test>',
      to: ['player@example.com'],
      subject: 'Hello',
      html: '<p>Hi</p>',
      text: 'Hi',
    });
  });

  it('throws with the provider error when Resend rejects the request', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue(
        new Response('{"message":"Domain not verified"}', { status: 403 }),
      );
    const sender = new ResendEmailSender({
      apiKey: 're_test',
      from: 'no-reply@minerelay.test',
      fetchImpl: fetchMock,
    });

    await expect(sender.send(message)).rejects.toThrow(
      /Resend request failed \(403\).*Domain not verified/,
    );
  });
});

describe('createEmailSenderFromEnv', () => {
  it('uses Resend when API key and sender address are configured', () => {
    const sender = createEmailSenderFromEnv({
      RESEND_API_KEY: 're_test',
      EMAIL_FROM: 'no-reply@minerelay.test',
    });

    expect(sender.kind).toBe('resend');
  });

  it('falls back to the console sender when Resend is not configured', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    expect(createEmailSenderFromEnv({}).kind).toBe('console');
    expect(createEmailSenderFromEnv({ RESEND_API_KEY: 're_test' }).kind).toBe(
      'console',
    );

    warn.mockRestore();
  });

  it('warns loudly when production runs without an email provider', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    createEmailSenderFromEnv({ NODE_ENV: 'production' });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('RESEND_API_KEY'),
    );
    warn.mockRestore();
  });
});

describe('auth email templates', () => {
  it('builds a verification email containing the link', () => {
    const email = buildVerificationEmail({
      to: 'player@example.com',
      url: 'https://api.test/verify?token=abc&x=1',
    });

    expect(email.to).toBe('player@example.com');
    expect(email.subject).toMatch(/verify/i);
    expect(email.text).toContain('https://api.test/verify?token=abc&x=1');
    expect(email.html).toContain(
      'href="https://api.test/verify?token=abc&amp;x=1"',
    );
  });

  it('builds a password reset email containing the link', () => {
    const email = buildPasswordResetEmail({
      to: 'player@example.com',
      url: 'https://api.test/reset?token=abc',
    });

    expect(email.subject).toMatch(/reset/i);
    expect(email.text).toContain('https://api.test/reset?token=abc');
  });

  it('escapes HTML-significant characters in the link', () => {
    const email = buildVerificationEmail({
      to: 'player@example.com',
      url: 'https://api.test/"><script>',
    });

    expect(email.html).not.toContain('<script>');
  });
});
