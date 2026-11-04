import { emailColors, emailLayout, escapeHtml } from './email-template-layout';

export function passwordResetEmail(
  name: string,
  resetUrl: string,
  iconUrl?: string,
) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);
  const icon = iconUrl
    ? `<img src="${escapeHtml(iconUrl)}" alt="" style="display:block;border:0;">`
    : '';

  return {
    subject: 'Reset your Invoice Studio password',
    text: `Hi ${name},\n\nUse this secure link to choose a new Invoice Studio password:\n${resetUrl}\n\nThis link expires in 30 minutes. If you did not request a password reset, you can ignore this email.`,
    html: emailLayout(`
      <tr><td style="padding:91px 40px 0;"><div style="width:122px;height:4px;border-radius:4px;background:${emailColors.gold};"></div></td></tr>
      <tr>
        <td style="padding:13px 50px 0;">
          <table role="presentation" width="500" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
            <tr>
              <td width="64" valign="middle" style="width:64px;">${icon}</td>
              <td width="25" style="width:25px;font-size:0;line-height:0;">&nbsp;</td>
              <td width="411" valign="top" style="width:411px;color:${emailColors.ink};">
                <h1 style="margin:0;font-family:Aclonica,Georgia,serif;font-size:34px;font-weight:400;line-height:47px;">Reset your Password</h1>
                <p style="margin:8px 0 0;font-family:Archivo,Arial,sans-serif;font-size:16px;line-height:24px;">You're almost there! Complete this quick step to access your Invoice Generator</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td style="height:4px;padding:0 40px 0 438px;"><div style="height:4px;border-radius:4px;background:${emailColors.gold};"></div></td></tr>
      <tr>
        <td style="padding:24px 50px 0;color:${emailColors.ink};font-family:Archivo,Arial,sans-serif;">
          <h2 style="margin:0;font-family:Aclonica,Georgia,serif;font-size:28px;font-weight:400;line-height:34px;">We received a request to reset your password.</h2>
          <p style="margin:16px 0 0;font-size:16px;line-height:28px;">Hi ${safeName},<br><br>Click the button below to choose a new password and get back into your Invoice generator.</p>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:16px 38px 0;">
          <table role="presentation" width="519" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
            <tr><td align="center" height="50" bgcolor="${emailColors.gold}" style="height:50px;border-radius:25px;"><a href="${safeUrl}" style="display:block;color:#171615;font-family:Archivo,Arial,sans-serif;font-size:18px;font-weight:700;line-height:50px;text-decoration:none;">Reset Password</a></td></tr>
            <tr><td style="padding-top:32px;color:${emailColors.ink};font-family:Archivo,Arial,sans-serif;font-size:12px;line-height:20px;">This secure link expires in 30 minutes and can only be used once.<br><br>If you didn’t request a password reset, you can safely ignore this email.</td></tr>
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
