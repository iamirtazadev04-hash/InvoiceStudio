export const SAMPLE = 'Northline Studio';
export const NUMBER = 'INV-0042';
export const CURRENCIES = ['USD', 'PKR', 'EUR', 'GBP', 'AED', 'INR'];
export const MAX_LINES = 5;

export const due = new Date(Date.now() + 14 * 864e5).toLocaleDateString('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatMoney(n, currency) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

/* s: subtotal, x: tax, t: total */
export function sums(d) {
  const s = d.items.reduce((a, r) => a + (+r[1] || 0) * (+r[2] || 0), 0);
  const x = (s * (+d.tax || 0)) / 100;
  return { s, x, t: s + x };
}

/* What the user typed -> what gets drawn. Items become [description, quantity, price]. */
export function toInvoice(form) {
  return {
    business: form.business.trim() || SAMPLE,
    client: form.client.trim() || 'Your client',
    currency: form.currency,
    tax: Math.max(0, +form.tax || 0),
    items: form.items.map((r) => [r.description, r.quantity, r.price]),
  };
}

export function shareLinks(d) {
  const lines = d.items.map((i) => (i[0] || 'Item') + ': ' + formatMoney(i[1] * i[2], d.currency));
  const message =
    `Invoice ${NUMBER} from ${d.business} to ${d.client}\n${lines.join('\n')}` +
    `\nTotal due: ${formatMoney(sums(d).t, d.currency)}\nDue: ${due}`;
  return {
    whatsapp: 'https://wa.me/?text=' + encodeURIComponent(message),
    email:
      'mailto:?subject=' + encodeURIComponent(`Invoice ${NUMBER} from ${d.business}`) + '&body=' + encodeURIComponent(message),
  };
}
