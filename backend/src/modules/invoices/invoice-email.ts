import {
  emailColors,
  emailLayout,
  escapeHtml,
} from '../auth/email-templates/email-template-layout';

const accentBar = '#b69b73';
const gold = emailColors.gold;
const onGold = '#171615';
const fontStyles = `<style type="text/css">
        @import url('https://fonts.googleapis.com/css2?family=Aclonica&family=Archivo:wght@400;500;600;700&display=swap');
      </style>`;

export interface InvoiceEmailInput {
  clientName: string;
  businessName: string;
  tagline?: string | null;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
  pdfUrl: string;
  message?: string;
}

/** The email a client receives when an invoice is sent. Same look as the account emails. */
export function invoiceEmail(input: InvoiceEmailInput): { subject: string; text: string; html: string } {
  const tagline = input.tagline?.trim();
  const intro = input.message?.trim() || `Your invoice from ${input.businessName} is ready. Here is a quick summary.`;
  const subject = `Invoice ${input.invoiceNumber} from ${input.businessName} · ${input.amount} due ${input.dueDate}`;

  const text = [
    `Hi ${input.clientName},`,
    '',
    intro,
    '',
    `Invoice: ${input.invoiceNumber}`,
    `Due date: ${input.dueDate}`,
    `Amount due: ${input.amount}`,
    '',
    `View & download your PDF: ${input.pdfUrl}`,
    '',
    'Thank you for your business!',
    input.businessName,
    ...(tagline ? [tagline] : []),
  ].join('\n');

  const e = escapeHtml;
  const row = (label: string, value: string, big = false) => `<tr>
<td style="padding:12px 0;border-bottom:1px solid #2b2722;font-family:'Archivo',Arial,sans-serif;font-size:14px;color:${emailColors.muted};">${label}</td>
<td align="right" style="padding:12px 0;border-bottom:1px solid #2b2722;font-family:'Archivo',Arial,sans-serif;font-size:${big ? 24 : 16}px;font-weight:700;color:${big ? gold : emailColors.ink};">${e(value)}</td>
</tr>`;

  const html = emailLayout(
    `
      <tr><td style="padding:48px 40px 0;"><div style="font-family:Aclonica,Georgia,serif;font-size:28px;line-height:34px;color:${emailColors.ink};">Invoice XD</div></td></tr>
      <tr><td style="padding:20px 40px 0;"><div style="width:122px;height:4px;border-radius:28px;background:${accentBar};"></div></td></tr>
      <tr>
        <td style="padding:20px 50px 0;">
          <h1 style="margin:0;font-family:'Aclonica',Georgia,serif;font-size:34px;font-weight:400;line-height:42px;color:${emailColors.ink};">Invoice from ${e(input.businessName)}</h1>
          <p style="margin:8px 0 0;font-family:'Archivo',Arial,sans-serif;font-size:16px;font-weight:400;line-height:24px;color:${emailColors.muted};">Your invoice is ready to view and download.</p>
        </td>
      </tr>
      <tr><td style="padding:24px 40px 0 438px;"><div style="height:4px;border-radius:28px;background:${accentBar};"></div></td></tr>
      <tr>
        <td style="padding:24px 50px 0;color:${emailColors.ink};">
          <h2 style="margin:0;font-family:'Aclonica',Georgia,serif;font-size:28px;font-weight:400;line-height:34px;color:${emailColors.ink};">Invoice ${e(input.invoiceNumber)}</h2>
          <p style="margin:16px 0 0;font-family:'Archivo',Arial,sans-serif;font-size:16px;font-weight:400;line-height:28px;color:${emailColors.muted};">Hi ${e(input.clientName)},<br><br>${e(intro).replace(/\n/g, '<br>')}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 50px 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;border-top:1px solid #2b2722;">
            ${row('Invoice', input.invoiceNumber)}
            ${row('Due date', input.dueDate)}
            ${row('Amount due', input.amount, true)}
          </table>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:32px 40px 0;">
          <table role="presentation" width="520" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:520px;border-collapse:collapse;">
            <tr>
              <td align="center" height="50" bgcolor="${gold}" style="height:50px;border-radius:25px;background:${gold};">
                <a href="${e(input.pdfUrl)}" style="display:block;height:50px;font-family:'Archivo',Arial,sans-serif;font-size:18px;font-weight:700;line-height:50px;color:${onGold};text-align:center;text-decoration:none;">View &amp; download your PDF</a>
              </td>
            </tr>
            <tr>
              <td style="padding-top:24px;font-family:'Archivo',Arial,sans-serif;font-size:14px;font-weight:400;line-height:22px;color:${emailColors.ink};">Thank you for your business!<br><strong>${e(input.businessName)}</strong>${tagline ? `<br><span style="color:${emailColors.muted};font-style:italic;">${e(tagline)}</span>` : ''}</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td height="32" style="height:32px;font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr>
        <td align="center" height="67" bgcolor="${gold}" style="height:67px;background:${gold};font-family:'Archivo',Arial,sans-serif;font-size:10px;font-weight:500;line-height:20px;color:${onGold};text-align:center;">
          &copy; 2026 Invoice XD. All rights reserved.<br>
          Sent on behalf of ${e(input.businessName)} using Invoice XD
        </td>
      </tr>
    `,
    fontStyles,
  );
  return { subject, text, html };
}
