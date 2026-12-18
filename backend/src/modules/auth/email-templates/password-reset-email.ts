import { emailColors, emailLayout, escapeHtml } from './email-template-layout';

const accentBar = '#b69b73';
const gold = emailColors.gold;
const onGold = '#171615';
const fontStyles = `<style type="text/css">
        @import url('https://fonts.googleapis.com/css2?family=Aclonica&family=Archivo:wght@400;500;600;700&display=swap');
      </style>`;

export function passwordResetEmail(
  name: string,
  resetUrl: string,
  iconUrl?: string,
  logoUrl?: string,
) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);
  const logo = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" width="188" height="57" alt="Invoice XD" style="display:block;width:188px;height:57px;border:0;font-family:Aclonica,Georgia,serif;font-size:28px;color:${emailColors.ink};">`
    : `<div style="font-family:Aclonica,Georgia,serif;font-size:28px;line-height:34px;color:${emailColors.ink};">Invoice XD</div>`;
  const icon = iconUrl
    ? `<img src="${escapeHtml(iconUrl)}" width="64" height="64" alt="Invoice XD" style="display:block;width:64px;height:64px;border:0;">`
    : `<div style="width:64px;height:64px;border-radius:16px;background:#2b2722;color:${gold};font-family:Aclonica,Georgia,serif;font-size:20px;line-height:64px;text-align:center;">XD</div>`;

  return {
    subject: 'Reset your Invoice XD password',
    text: `Hi ${name},\n\nWe received a request to reset your password.\n\nClick the button below to choose a new password and get back into Invoice XD.\n${resetUrl}\n\nThis verification link will expire in 1 hour.\nIf you didn't request a password reset, you can safely ignore this email.`,
    html: emailLayout(
      `
      <tr><td style="padding:48px 40px 0;">${logo}</td></tr>
      <tr><td style="padding:20px 40px 0;"><div style="width:122px;height:4px;border-radius:28px;background:${accentBar};"></div></td></tr>
      <tr>
        <td style="padding:20px 50px 0;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;">
            <tr>
              <td width="64" valign="top" style="width:64px;">${icon}</td>
              <td width="24" style="width:24px;font-size:0;line-height:0;">&nbsp;</td>
              <td valign="top" style="color:${emailColors.ink};">
                <h1 style="margin:0;font-family:'Aclonica',Georgia,serif;font-size:34px;font-weight:400;line-height:42px;color:${emailColors.ink};">Reset Your Password</h1>
                <p style="margin:8px 0 0;font-family:'Archivo',Arial,sans-serif;font-size:16px;font-weight:400;line-height:24px;color:${emailColors.muted};">You're almost there. Complete this quick step to access your Invoice XD workspace.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td style="padding:24px 40px 0 438px;"><div style="height:4px;border-radius:28px;background:${accentBar};"></div></td></tr>
      <tr>
        <td style="padding:24px 50px 0;color:${emailColors.ink};">
          <h2 style="margin:0;font-family:'Aclonica',Georgia,serif;font-size:28px;font-weight:400;line-height:34px;color:${emailColors.ink};">We received a request to reset your password.</h2>
          <p style="margin:16px 0 0;font-family:'Archivo',Arial,sans-serif;font-size:16px;font-weight:400;line-height:28px;color:${emailColors.muted};">Hi ${safeName},<br><br>Click the button below to choose a new password and get back into Invoice XD.</p>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:32px 40px 0;">
          <table role="presentation" width="520" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:520px;border-collapse:collapse;">
            <tr>
              <td align="center" height="50" bgcolor="${gold}" style="height:50px;border-radius:25px;background:${gold};">
                <a href="${safeUrl}" style="display:block;height:50px;font-family:'Archivo',Arial,sans-serif;font-size:18px;font-weight:700;line-height:50px;color:${onGold};text-align:center;text-decoration:none;">Reset Password</a>
              </td>
            </tr>
            <tr>
              <td style="padding-top:24px;font-family:'Archivo',Arial,sans-serif;font-size:12px;font-weight:400;line-height:20px;color:${emailColors.muted};">This verification link will expire in 1 hour.<br><br>If you didn&apos;t request a password reset, you can safely ignore this email.</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td height="32" style="height:32px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td align="center" height="67" bgcolor="${gold}" style="height:67px;background:${gold};font-family:'Archivo',Arial,sans-serif;font-size:10px;font-weight:500;line-height:20px;color:${onGold};text-align:center;">
          &copy; 2026 Invoice XD. All rights reserved.<br>
          Privacy Policy &nbsp;|&nbsp; Terms of Service &nbsp;|&nbsp; Contact Support
        </td>
      </tr>
    `,
      fontStyles,
    ),
  };
}
