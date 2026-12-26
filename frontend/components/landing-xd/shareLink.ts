/*
 * A link to an invoice with no server behind it: the invoice travels in the part after "#", which
 * browsers never send anywhere. The logo is left out, it would make the link far too long.
 */

export type SharedInvoice = {
  v: number; // design
  b: string; // business
  c: string; // client
  cur: string;
  tax: number;
  due: string;
  items: [string, number, number][];
  col?: string; // brand colour taken from a logo
};

export const SHARE_PATH = "/public/shared";

export function shareUrl(invoice: SharedInvoice) {
  const bytes = new TextEncoder().encode(JSON.stringify(invoice));
  const code = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${window.location.origin}${SHARE_PATH}#${code}`;
}

/* anyone can edit a link, so every field is checked before it reaches the page */
export function readShared(hash: string): SharedInvoice | null {
  try {
    const binary = atob(hash.replace(/^#/, "").replace(/-/g, "+").replace(/_/g, "/"));
    const x = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))));
    const text = (value: unknown) => String(value ?? "").slice(0, 60);
    const amount = (value: unknown) => (Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0);
    if (!Array.isArray(x.items) || !x.items.length) return null;
    return {
      v: Math.min(4, Math.floor(amount(x.v))),
      b: text(x.b),
      c: text(x.c),
      cur: /^[A-Z]{3}$/.test(x.cur) ? x.cur : "USD",
      tax: amount(x.tax),
      due: text(x.due),
      items: x.items.slice(0, 5).map((row: unknown[]) => [text(row[0]), amount(row[1]), amount(row[2])]),
      col: /^#[0-9a-f]{6}$/i.test(x.col) ? x.col : undefined,
    };
  } catch {
    return null;
  }
}
