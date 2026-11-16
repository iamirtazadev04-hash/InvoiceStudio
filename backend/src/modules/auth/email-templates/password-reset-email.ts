import { emailColors, emailLayout, escapeHtml } from './email-template-layout';

// Exact palette from the Figma "Reset - Email Template" frame (36:1579).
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
) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);
  const icon = iconUrl
    ? `<img src="${escapeHtml(iconUrl)}" width="84" height="84" alt="" style="display:block;width:84px;height:84px;border:0;">`
    : '&nbsp;';

  return {
    subject: 'Reset your InvoiceStudio password',
    text: `Hi ${name},\n\nWe received a request to reset your password.\n\nClick the button below to choose a new password and get back into your Invoice generator.\n${resetUrl}\n\nThis verification link will expire in 1 hours.\nIf you didn’t request a password reset, you can safely ignore this email.`,
    html: emailLayout(
      `
      <tr>
        <td style="height:34px;padding:41px 0 0 36px;">
          <div style="height:34px;font-family:'Archivo',Arial,Helvetica,sans-serif;font-size:34px;font-weight:600;line-height:34px;color:${emailColors.ink};white-space:nowrap;">Logo</div>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 0 0 40px;font-size:0;line-height:0;">
          <div style="width:122px;height:4px;border-radius:28px;background:${accentBar};font-size:0;line-height:0;">&nbsp;</div>
        </td>
      </tr>
      <tr>
        <td height="107" valign="top" style="height:107px;padding:13px 0 0;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="border-collapse:collapse;">
            <tr>
              <td width="84" valign="top" style="width:84px;height:84px;font-size:0;line-height:0;">${icon}</td>
              <td width="5" style="width:5px;font-size:0;line-height:0;">&nbsp;</td>
              <td width="411" valign="top" style="width:411px;color:${emailColors.ink};">
                <div style="margin:0;font-family:'Aclonica',Georgia,serif;font-size:34px;font-weight:400;line-height:47px;color:${emailColors.ink};text-transform:capitalize;">Reset your Password</div>
                <div style="margin:8px 0 0;font-family:'Archivo',Arial,sans-serif;font-size:16px;font-weight:400;line-height:24px;color:${emailColors.ink};">You're almost there! Complete this quick step to access your Invoice Generator</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:0 0 0 438px;font-size:0;line-height:0;">
          <div style="width:122px;height:4px;border-radius:28px;background:${accentBar};font-size:0;line-height:0;">&nbsp;</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 0 0 50px;color:${emailColors.ink};">
          <div style="width:502px;max-width:502px;">
            <div style="margin:0;font-family:'Aclonica',Georgia,serif;font-size:28px;font-weight:400;line-height:34px;color:${emailColors.ink};">We received a request to reset your password.</div>
            <div style="padding-top:16px;font-family:'Archivo',Arial,sans-serif;font-size:16px;font-weight:400;line-height:28px;color:${emailColors.ink};text-transform:capitalize;">Hi ${safeName},<br><br>Click the button below to choose a new password and get back into your Invoice generator.</div>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 0 0 38px;">
          <table role="presentation" width="519" cellspacing="0" cellpadding="0" border="0" style="width:519px;border-collapse:collapse;">
            <tr>
              <td align="center" height="50" bgcolor="${gold}" style="height:50px;border-radius:24px;background:${gold};">
                <a href="${safeUrl}" style="display:block;height:50px;font-family:'Archivo',Arial,sans-serif;font-size:18px;font-weight:700;line-height:50px;color:${onGold};text-align:center;text-decoration:none;">Reset Password</a>
              </td>
            </tr>
            <tr>
              <td style="padding-top:23px;font-family:'Archivo',Arial,sans-serif;font-size:12px;font-weight:400;color:${emailColors.ink};">
                <div style="line-height:8px;">This verification link will expire in 1 hours.<br>&nbsp;</div>
                <div style="padding-top:2px;line-height:20px;">If you didn’t request a password reset, you can safely ignore this email</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td height="30" style="height:30px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td align="center" height="67" bgcolor="${gold}" style="height:67px;background:${gold};font-family:'Archivo',Arial,sans-serif;font-size:10px;font-weight:500;line-height:20px;color:${onGold};text-align:center;text-transform:capitalize;">
          © 2026 Invoice generator. All rights reserved.<br>
          Privacy Policy • Terms of Service • Contact Support
        </td>
      </tr>
    `,
      fontStyles,
    ),
  };
}
