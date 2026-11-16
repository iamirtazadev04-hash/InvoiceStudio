const colors = {
  background: '#171615',
  gold: '#d6c5a7',
  muted: '#b8aea1',
  ink: '#ffffff',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character] ?? character;
  });
}

export function emailLayout(content: string, headHtml = ''): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${headHtml}
    <meta name="color-scheme" content="dark">
    <title>InvoiceStudio · THE NEVON</title>
  </head>
  <body style="margin:0;padding:0;background:${colors.background};font-family:Arial,Helvetica,sans-serif;color:${colors.ink};">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;background:${colors.background};">
      <tr>
        <td align="center" style="padding:0;">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;border-collapse:collapse;border-radius:8px;background:${colors.background};">
            <tr><td style="display:none;font-size:1px;line-height:1px;color:${colors.background};">InvoiceStudio</td></tr>
            ${content}
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export const emailColors = colors;
