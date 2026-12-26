import { accountLinkEmail } from './account-link-email';

export function verificationEmail(name: string, verificationUrl: string, siteUrl: string) {
  return {
    subject: 'Verify your Invoice XD email',
    text: `Hi ${name},\n\nConfirm your email address to activate your account.\n\nOpen this link to verify your email and start creating invoices:\n${verificationUrl}\n\nDidn't create an account? You can safely ignore this email.`,
    html: accountLinkEmail({
      siteUrl,
      name,
      link: verificationUrl,
      heading: 'Verify your email',
      intro: 'Confirm your email address to activate your account.',
      message: 'Click the button below to verify your email and start creating your invoices.',
      item: 'Email verification link',
      button: 'Verify Email',
      note: "Didn't create an account? You can safely ignore this email.",
    }),
  };
}
