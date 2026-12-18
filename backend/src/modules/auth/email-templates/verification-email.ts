import { emailColors, emailLayout, escapeHtml } from './email-template-layout';

export function verificationEmail(
  name: string,
  verificationUrl: string,
  iconUrl?: string,
  logoUrl?: string,
) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(verificationUrl);
  const logo = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" width="188" height="57" alt="Invoice XD" style="display:block;width:188px;height:57px;border:0;font-family:Aclonica,Georgia,serif;font-size:28px;color:${emailColors.ink};">`
    : `<div style="font-family:Aclonica,Georgia,serif;font-size:28px;line-height:34px;color:${emailColors.ink};">Invoice XD</div>`;
  const icon = iconUrl
    ? `<img src="${escapeHtml(iconUrl)}" width="64" height="64" alt="Invoice XD" style="display:block;width:64px;height:64px;border:0;">`
    : `<div style="width:64px;height:64px;border-radius:16px;background:#2b2722;color:${emailColors.gold};font-family:Aclonica,Georgia,serif;font-size:20px;line-height:64px;text-align:center;">XD</div>`;

  return {
    subject: 'Verify your Invoice XD email',
    text: `Hi ${name},\n\nVerify your email address to finish setting up your Invoice XD account:\n${verificationUrl}\n\nThis link expires in 24 hours. If you did not create an account, you can ignore this email.`,
    html: emailLayout(`
      <tr><td style="padding:48px 40px 0;">${logo}</td></tr>
      <tr><td style="padding:20px 40px 0;"><div style="width:122px;height:4px;border-radius:4px;background:${emailColors.gold};"></div></td></tr>
      <tr>
        <td style="padding:20px 50px 0;">
          <table role="presentation" width="500" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
            <tr>
              <td width="64" valign="middle" style="width:64px;">${icon}</td>
              <td width="24" style="width:24px;font-size:0;line-height:0;">&nbsp;</td>
              <td valign="top" style="color:${emailColors.ink};">
                <h1 style="margin:0;font-family:Aclonica,Georgia,serif;font-size:34px;font-weight:400;line-height:42px;">Confirm Your Email</h1>
                <p style="margin:8px 0 0;font-family:Archivo,Arial,sans-serif;font-size:16px;line-height:24px;color:${emailColors.muted};">Verify your email address to activate your Invoice XD account and access your invoicing workspace.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td style="padding:24px 40px 0 438px;"><div style="height:4px;border-radius:4px;background:${emailColors.gold};"></div></td></tr>
      <tr>
        <td style="padding:24px 50px 0;color:${emailColors.ink};font-family:Archivo,Arial,sans-serif;">
          <h2 style="margin:0;font-family:Aclonica,Georgia,serif;font-size:28px;font-weight:400;line-height:34px;">Secure Your Account</h2>
          <p style="margin:16px 0 0;font-size:16px;line-height:28px;color:${emailColors.muted};">Hi ${safeName},<br><br>Please confirm your email address to complete your registration and start creating, managing, and sharing professional invoices with ease.</p>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:32px 40px 0;">
          <table role="presentation" width="520" cellspacing="0" cellpadding="0" style="width:100%;max-width:520px;border-collapse:collapse;">
            <tr><td align="center" height="50" bgcolor="${emailColors.gold}" style="height:50px;border-radius:25px;background:${emailColors.gold};"><a href="${safeUrl}" style="display:block;color:#171615;font-family:Archivo,Arial,sans-serif;font-size:18px;font-weight:700;line-height:50px;text-decoration:none;">Verify Email</a></td></tr>
            <tr><td style="padding-top:24px;color:${emailColors.muted};font-family:Archivo,Arial,sans-serif;font-size:12px;line-height:20px;">This verification link will expire in 24 hours.<br><br>If you didn&apos;t create an Invoice XD account, you can safely ignore this email.</td></tr>
          </table>
        </td>
      </tr>
      <tr><td height="32" style="height:32px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td align="center" height="67" bgcolor="${emailColors.gold}" style="height:67px;background:${emailColors.gold};color:#171615;font-family:Archivo,Arial,sans-serif;font-size:10px;font-weight:500;line-height:20px;">
          &copy; 2026 Invoice XD. All rights reserved.<br>
          Privacy Policy &nbsp;|&nbsp; Terms of Service &nbsp;|&nbsp; Contact Support
        </td>
      </tr>
    `),
  };
}
