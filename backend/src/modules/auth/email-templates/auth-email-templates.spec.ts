import { passwordResetEmail } from './password-reset-email';
import { verificationEmail } from './verification-email';

describe('account email templates', () => {
  it('renders a branded verification email and escapes user-controlled values', () => {
    const email = verificationEmail(
      '<Alex & Co>',
      'https://invoicestudio.example/verify-email?token=abc',
    );

    expect(email.subject).toContain('Verify');
    expect(email.html).toContain('InvoiceStudio');
    expect(email.html).toContain('&lt;Alex &amp; Co&gt;');
    expect(email.html).not.toContain('<Alex & Co>');
    expect(email.html).toContain('will expire in 24 hours');
    expect(email.text).toContain('https://invoicestudio.example/verify-email');
  });

  it('renders the Figma-matched reset email', () => {
    const email = passwordResetEmail(
      'Alex Morgan',
      'https://invoicestudio.example/reset-password?token=abc',
      'https://invoicestudio.example/figma/reset-password-icon.png',
    );

    expect(email.subject).toContain('Reset');
    expect(email.html).toContain('expire in 1 hours');
    expect(email.html).toContain('Invoice Generator');
    expect(email.html).toContain('© 2026 Invoice generator. All rights reserved.');
    expect(email.html).toContain(
      'https://invoicestudio.example/figma/reset-password-icon.png',
    );
    expect(email.html).toContain('#b69b73');
    expect(email.html).toContain('width:519px');
    expect(email.html).toContain('border-radius:24px');
    expect(email.html).toContain('Hi Alex Morgan,');
    expect(email.text).toContain('https://invoicestudio.example/reset-password');
  });
});
