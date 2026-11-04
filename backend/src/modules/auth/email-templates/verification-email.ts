import { emailColors, emailLayout, escapeHtml } from './email-template-layout';

export function verificationEmail(
  name: string,
  verificationUrl: string,
  iconUrl?: string,
) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(verificationUrl);
  const icon = iconUrl
    ? `<img src="${escapeHtml(iconUrl)}" alt="" style="display:block;border:0;">`
    : '';

  return {
    subject: 'Verify your Invoice Studio email',
    text: `Hi ${name},\n\nVerify your email address to finish setting up your Invoice Studio account:\n${verificationUrl}\n\nThis link expires in 24 hours. If you did not create an account, you can ignore this email.`,
    html: emailLayout(`
      <tr><td style="padding:100px 40px 0;"><div style="width:122px;height:4px;border-radius:4px;background:${emailColors.gold};"></div></td></tr>
      <tr>
        <td style="padding:4px 50px 0;">
          <table role="presentation" width="500" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
            <tr>
              <td width="64" valign="middle" style="width:64px;">${icon}</td>
              <td width="25" style="width:25px;font-size:0;line-height:0;">&nbsp;</td>
              <td width="411" valign="top" style="width:411px;color:${emailColors.ink};">
                <h1 style="margin:0;font-family:Aclonica,Georgia,serif;font-size:34px;font-weight:400;line-height:47px;">Confirm Your Email</h1>
                <p style="margin:8px 0 0;font-family:Archivo,Arial,sans-serif;font-size:16px;line-height:24px;">Verify your email address to activate your Invoice Studio account and access your invoicing workspace.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td height="7" style="height:7px;padding:3px 40px 0 438px;"><div style="height:4px;border-radius:4px;background:${emailColors.gold};"></div></td></tr>
      <tr>
        <td style="padding:21px 50px 0;color:${emailColors.ink};font-family:Archivo,Arial,sans-serif;">
          <h2 style="margin:0;font-family:Aclonica,Georgia,serif;font-size:28px;font-weight:400;line-height:34px;">Secure Your Account!</h2>
          <p style="margin:16px 0 0;font-size:16px;line-height:28px;">Hi ${safeName},<br><br>Please confirm your email address to complete your registration and start creating, managing, and sharing professional invoices with ease.</p>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:30px 38px 0;">
          <table role="presentation" width="519" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
            <tr><td align="center" height="50" bgcolor="${emailColors.gold}" style="height:50px;border-radius:25px;"><a href="${safeUrl}" style="display:block;color:#171615;font-family:Archivo,Arial,sans-serif;font-size:18px;font-weight:700;line-height:50px;text-decoration:none;">Verify Email</a></td></tr>
            <tr><td style="padding-top:32px;color:${emailColors.ink};font-family:Archivo,Arial,sans-serif;font-size:12px;line-height:20px;">This verification link will expire in 24 hours.<br><br>If you didn't create an Invoice generator account, you can safely ignore this email.</td></tr>
          </table>
        </td>
      </tr>
      <tr><td height="30" style="height:30px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td align="center" height="67" bgcolor="${emailColors.gold}" style="height:67px;background:${emailColors.gold};color:#171615;font-family:Archivo,Arial,sans-serif;font-size:10px;font-weight:500;line-height:20px;">
          © 2026 Invoice generator. All rights reserved.<br>
          Privacy Policy • Terms of Service • Contact Support
        </td>
      </tr>
    `),
  };
}
