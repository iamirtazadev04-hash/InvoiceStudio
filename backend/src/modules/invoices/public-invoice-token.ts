import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_SEPARATOR = '.';
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function signInvoiceId(invoiceId: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`public-invoice:${invoiceId}`)
    .digest('base64url');
}

export function createPublicInvoiceToken(
  invoiceId: string,
  secret: string,
): string {
  const payload = Buffer.from(invoiceId, 'utf8').toString('base64url');
  const signature = signInvoiceId(invoiceId, secret);
  return `${payload}${TOKEN_SEPARATOR}${signature}`;
}

export function verifyPublicInvoiceToken(
  token: string,
  secret: string,
): string | null {
  const parts = token.split(TOKEN_SEPARATOR);
  if (parts.length !== 2) return null;
  const [payload, providedSignature] = parts;
  if (!payload || !providedSignature) return null;

  let invoiceId: string;
  try {
    invoiceId = Buffer.from(payload, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  if (!UUID_REGEX.test(invoiceId)) return null;

  const expectedSignature = signInvoiceId(invoiceId, secret);
  const providedBuf = Buffer.from(providedSignature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(providedBuf, expectedBuf)) return null;

  return invoiceId;
}
