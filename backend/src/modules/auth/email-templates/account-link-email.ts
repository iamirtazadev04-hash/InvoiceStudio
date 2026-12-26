import { escapeHtml } from './email-template-layout';

const page = '#f7f5ff';
const ink = '#27216f';
const body = '#3f3b39';
const muted = '#57524f';
const orange = '#b4511f';
const purple = '#773a90';
const brandGradient = `linear-gradient(120deg,#a84d65 0%,${purple} 50%,#3a4fc4 100%)`;
const font = "font-family:Aclonica,'Trebuchet MS',Verdana,sans-serif;font-weight:400;";
const table = 'role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"';
const supportEmail = 'iamirtazadev04@gmail.com';

/** "Just 1 click" in the brand gradient. Mail apps do not support gradient text, so each letter has its own colour. */
const justOneClick = [
  ['J', '#a24b6a'], ['u', '#9c4970'], ['s', '#964676'], ['t', '#91447a'], [' ', ''],
  ['1', '#803d88'], [' ', ''],
  ['c', '#6b3e95'], ['l', '#66409a'], ['i', '#61429e'], ['c', '#5945a5'], ['k', '#4a4ab4'],
]
  .map(([letter, color]) => (color ? `<span style="color:${color};">${letter}</span>` : letter))
  .join('');

export type AccountLinkEmail = {
  siteUrl: string;
  name: string;
  link: string;
  heading: string;
  intro: string;
  message: string;
  item: string;
  button: string;
  note: string;
};

/** Shared design of the emails that ask the reader to open one account link. */
export function accountLinkEmail(options: AccountLinkEmail): string {
  const text = (value: string) => escapeHtml(value);
  const site = (path: string) => escapeHtml(new URL(path, options.siteUrl).toString());
  const footerLink = (href: string, label: string, color: string) =>
    `<a href="${href}" style="color:${color};text-decoration:underline;white-space:nowrap;">${label}</a>`;
  // The notch is a circle centred on the card's edge: a half circle inside it, and a shadow for the half outside.
  const notch = (side: 'left' | 'right') => {
    const left = side === 'left';
    return `<td width="32" align="${side}" style="width:32px;font-size:0;line-height:0;"><div style="width:24px;height:24px;border-radius:12px;box-shadow:${left ? '-' : ''}12px 0 0 ${page};"><div style="width:12px;height:24px;border-radius:${left ? '0 12px 12px 0' : '12px 0 0 12px'};background:${page};${left ? '' : 'margin-left:12px;'}"></div></div></td>`;
  };

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light only">
    <meta name="supported-color-schemes" content="light only">
    <title>${text(options.heading)}</title>
    <style type="text/css">
      @import url('https://fonts.googleapis.com/css2?family=Aclonica&display=swap');
      @media only screen and (max-width:480px) {
        .gutter { padding-left:16px !important; padding-right:16px !important; }
        .hero { background-size:108px 151px,100% 100% !important; }
        .heading { font-size:26px !important; line-height:36px !important; }
        .card { padding-left:20px !important; padding-right:20px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:${page};-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${page};">${text(options.intro)}</div>
    <table ${table} bgcolor="${page}" style="border-collapse:collapse;background:${page};">
      <tr>
        <td align="center" style="padding:0;">
          <table ${table} style="width:100%;max-width:600px;border-collapse:collapse;">
            <tr>
              <td class="hero" bgcolor="${purple}" style="background-color:${purple};background-image:url('${site('/figma/email-hero-shapes.png')}'),${brandGradient};background-repeat:no-repeat;background-position:right top,left top;background-size:180px 251px,100% 100%;">
                <table ${table} style="border-collapse:collapse;">
                  <tr>
                    <td class="gutter" style="padding:32px 40px 0;">
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                        <tr>
                          <td width="52" valign="middle" style="width:52px;"><img src="${site('/figma/email-mark.png')}" width="52" height="34" alt="" style="display:block;width:52px;height:34px;border:0;"></td>
                          <td valign="middle" style="padding-left:12px;${font}font-size:22px;line-height:34px;color:#ffffff;">Invoice XD</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr><td class="gutter" style="padding:26px 40px 0;"><h1 class="heading" style="margin:0;${font}font-size:32px;line-height:40px;color:#ffffff;">${text(options.heading)}</h1></td></tr>
                  <tr><td class="gutter" style="padding:14px 40px 46px;"><p style="margin:0;max-width:360px;${font}font-size:14px;line-height:22px;color:#ffffff;">${text(options.intro)}</p></td></tr>
                  <tr>
                    <td class="gutter" style="padding:0 40px;">
                      <table ${table} style="border-collapse:separate;">
                        <tr><td class="card" bgcolor="#ffffff" style="padding:30px 32px 1px;border-radius:22px 22px 0 0;background:#ffffff;${font}font-size:14px;line-height:24px;color:${ink};">Hi ${text(options.name)},</td></tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0;">
                <div class="gutter" style="overflow:hidden;padding:0 40px 80px;">
                  <table ${table} style="border-collapse:separate;border-radius:0 0 22px 22px;background:#ffffff;box-shadow:0 28px 56px rgba(39,33,111,.15);">
                    <tr><td class="card" style="padding:4px 32px 0;${font}font-size:14px;line-height:24px;color:${body};">${text(options.message)}</td></tr>
                    <tr>
                      <td class="card" style="padding:19.5px 32px 0;">
                        <table ${table} bgcolor="#f4edf6" style="border-collapse:separate;border-radius:14px;background-color:#f4edf6;background-image:linear-gradient(120deg,#fdecef,#ecedfd);">
                          <tr>
                            <td style="padding:11.5px 0 0 18px;${font}font-size:11px;line-height:18px;color:${muted};">Description</td>
                            <td align="right" style="padding:11.5px 18px 0 0;${font}font-size:11px;line-height:18px;color:${muted};">Qty</td>
                          </tr>
                          <tr>
                            <td style="padding:6.5px 0 0 18px;${font}font-size:13px;line-height:20px;color:${ink};">${text(options.item)}</td>
                            <td align="right" style="padding:6.5px 18px 0 0;${font}font-size:13px;line-height:20px;color:${ink};">1</td>
                          </tr>
                          <tr><td colspan="2" style="padding:10px 18px 0;"><div style="height:1px;font-size:0;line-height:0;background:#c9c6e8;">&nbsp;</div></td></tr>
                          <tr>
                            <td style="padding:8px 0 13px 18px;${font}font-size:13px;line-height:28px;color:${ink};">Amount due</td>
                            <td align="right" style="padding:9px 18px 12px 0;white-space:nowrap;${font}font-size:20px;line-height:28px;color:${purple};">${justOneClick}</td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:8px 0 0;">
                        <table ${table} style="border-collapse:collapse;">
                          <tr>
                            ${notch('left')}
                            <td valign="middle" style="font-size:0;line-height:0;"><div style="height:1.5px;background-image:linear-gradient(90deg,#d5d2ee 62.5%,rgba(255,255,255,0) 62.5%);background-size:8px 100%;"></div></td>
                            ${notch('right')}
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr>
                      <td class="card" style="padding:9px 32px 0;">
                        <table ${table} style="border-collapse:separate;">
                          <tr>
                            <td align="center" bgcolor="${purple}" style="border-radius:29px;background-color:${purple};background-image:${brandGradient};box-shadow:0 12px 24px rgba(119,58,144,.33);">
                              <a href="${text(options.link)}" style="display:block;border-radius:29px;${font}font-size:16px;line-height:58px;color:#ffffff;text-align:center;text-decoration:none;">${text(options.button)}<img src="${site('/figma/email-arrow.png')}" width="30" height="14" alt="" style="display:inline-block;width:30px;height:14px;margin:2px 0 0 13px;border:0;vertical-align:middle;"></a>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <tr><td class="card" align="center" style="padding:20px 32px 26px;${font}font-size:11px;line-height:18px;color:${muted};text-align:center;">${text(options.note)}</td></tr>
                  </table>
                </div>
              </td>
            </tr>
            <tr>
              <td align="center" class="gutter" style="padding:10.5px 40px 0;${font}font-size:11px;line-height:18px;text-align:center;">
                ${footerLink(site('/privacy-policy'), 'Privacy Policy', ink)}<span style="display:inline-block;width:20px;"></span>${footerLink(site('/terms'), 'Terms of Service', ink)}<span style="display:inline-block;width:20px;"></span>${footerLink(`mailto:${supportEmail}`, 'Contact Support', orange)}
              </td>
            </tr>
            <tr><td align="center" class="gutter" style="padding:6px 40px 24px;${font}font-size:11px;line-height:18px;color:${muted};text-align:center;">&copy; ${new Date().getFullYear()} Invoice XD. All rights reserved.</td></tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
