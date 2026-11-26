import { passwordResetEmail } from './password-reset-email';
import { verificationEmail } from './verification-email';

describe('account email templates', () => {
  it('renders a branded verification email and escapes user-controlled values', () => {
    const email = verificationEmail(
      '<Alex & Co>',
      'https://invoicestudio.example/verify-email?token=abc',
      'https://invoicestudio.example/figma/53b62.svg',
    );

    expect(email.subject).toContain('Verify');
    expect(email.html).toContain('Invoice XD');
    expect(email.html).toContain('Confirm Your Email');
    expect(email.html).toContain('&lt;Alex &amp; Co&gt;');
    expect(email.html).not.toContain('<Alex & Co>');
    expect(email.html).toContain('will expire in 24 hours');
    expect(email.html).toContain('https://invoicestudio.example/figma/53b62.svg');
    expect(email.text).toContain('https://invoicestudio.example/verify-email');
  });

  it('renders the reset email with branded product identity', () => {
    const email = passwordResetEmail(
      'Alex Morgan',
      'https://invoicestudio.example/reset-password?token=abc',
      'https://invoicestudio.example/figma/reset-password-icon.png',
    );

    expect(email.subject).toContain('Reset');
    expect(email.html).toContain('Invoice XD');
    expect(email.html).toContain('Reset Your Password');
    expect(email.html).toContain('expire in 1 hour');
    expect(email.html).not.toContain('Invoice Generator');
    expect(email.html).not.toContain('Logo</div>');
    expect(email.html).toContain(
      'https://invoicestudio.example/figma/reset-password-icon.png',
    );
    expect(email.html).toContain('Hi Alex Morgan,');
    expect(email.text).toContain('https://invoicestudio.example/reset-password');
  });
});
