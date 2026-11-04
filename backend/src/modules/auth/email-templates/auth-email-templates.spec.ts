import { passwordResetEmail } from './password-reset-email';
import { verificationEmail } from './verification-email';

describe('account email templates', () => {
  it('renders a branded verification email and escapes user-controlled values', () => {
    const email = verificationEmail(
      '<Alex & Co>',
      'https://invoicestudio.example/verify-email?token=abc',
    );

    expect(email.subject).toContain('Verify');
    expect(email.html).toContain('INVOICE STUDIO');
    expect(email.html).toContain('&lt;Alex &amp; Co&gt;');
    expect(email.html).not.toContain('<Alex & Co>');
    expect(email.html).toContain('will expire in 24 hours');
    expect(email.text).toContain('https://invoicestudio.example/verify-email');
  });

  it('renders a plain-text alternative and a short-lived reset link', () => {
    const email = passwordResetEmail(
      'Alex Morgan',
      'https://invoicestudio.example/reset-password?token=abc',
    );

    expect(email.subject).toContain('Reset');
    expect(email.html).toContain('expires in 30 minutes');
    expect(email.html).toContain('only be used once');
    expect(email.text).toContain('https://invoicestudio.example/reset-password');
  });
});
