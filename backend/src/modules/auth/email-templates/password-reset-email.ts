import { accountLinkEmail } from './account-link-email';

export function passwordResetEmail(name: string, resetUrl: string, siteUrl: string) {
  return {
    subject: 'Reset your Invoice XD password',
    text: `Hi ${name},\n\nWe received a request to reset your account password.\n\nOpen this link to choose a new password and get back to your invoices:\n${resetUrl}\n\nDidn't request this? You can safely ignore this email.`,
    html: accountLinkEmail({
      siteUrl,
      name,
      link: resetUrl,
      heading: 'Reset your password',
      intro: 'We received a request to reset your account password.',
      message: 'Click the button below to choose a new password and get back to your invoices.',
      item: 'Password reset link',
      button: 'Reset Password',
      note: "Didn't request this? You can safely ignore this email.",
    }),
  };
}
