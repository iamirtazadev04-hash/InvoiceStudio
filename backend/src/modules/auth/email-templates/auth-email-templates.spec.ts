import { passwordResetEmail } from './password-reset-email';
import { verificationEmail } from './verification-email';

const site = 'https://invoicestudio.example';

describe('account email templates', () => {
  it('renders the verification email and escapes user-controlled values', () => {
    const link = `${site}/verify-email#token=abc`;
    const email = verificationEmail('<Alex & Co>', link, site);

    expect(email.subject).toContain('Verify');
    expect(email.html).toContain('Verify your email');
    expect(email.html).toContain('Hi &lt;Alex &amp; Co&gt;,');
    expect(email.html).not.toContain('<Alex & Co>');
    expect(email.html).toContain(`href="${link}"`);
    expect(email.text).toContain(link);
  });

  it('renders the reset email', () => {
    const link = `${site}/reset-password#token=abc`;
    const email = passwordResetEmail('Alex Morgan', link, site);

    expect(email.subject).toContain('Reset');
    expect(email.html).toContain('Reset your password');
    expect(email.html).toContain('Hi Alex Morgan,');
    expect(email.html).toContain(`href="${link}"`);
    expect(email.text).toContain(link);
  });

  it.each([
    ['verification', verificationEmail],
    ['reset', passwordResetEmail],
  ])('keeps the %s email free of expiry times and links to the site pages', (_name, template) => {
    const { html, text } = template('Alex', `${site}/x#token=abc`, site);

    expect(html + text).not.toMatch(/expire/i);
    for (const path of ['/privacy-policy', '/terms', '/figma/email-mark.png']) {
      expect(html).toContain(`${site}${path}"`);
    }
  });
});
