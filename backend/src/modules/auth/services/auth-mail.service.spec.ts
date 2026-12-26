import { AuthMailService } from './auth-mail.service';

describe('AuthMailService account links', () => {
  const sendMail = jest.fn().mockResolvedValue(undefined);
  const service = new AuthMailService(
    {
      appPublicUrl: 'https://www.example.com',
      mailHost: 'smtp.example.com',
      mailFrom: 'Invoice XD <noreply@example.com>',
      mailUser: 'mailer',
      mailPassword: 'unused',
    } as any,
    {} as any,
  );
  (service as any).transporter = { sendMail };

  beforeEach(() => sendMail.mockClear());

  it.each([
    ['/reset-password', () => service.sendPasswordResetEmail('a@example.com', 'Ali', 'tok_en-1')],
    ['/verify-email', () => service.sendVerificationEmail('a@example.com', 'Ali', 'tok_en-1')],
  ])('keeps the %s token out of the part of the link servers receive', async (path, send) => {
    await send();
    const { html, text } = sendMail.mock.calls[0][0];
    for (const body of [html, text]) {
      expect(body).toContain(`https://www.example.com${path}#token=tok_en-1`);
      expect(body).not.toMatch(/\?[^"\s]*token/);
    }
  });
});
