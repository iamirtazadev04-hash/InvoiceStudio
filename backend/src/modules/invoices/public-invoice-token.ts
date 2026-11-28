import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_SEPARATOR = '.';
const TOKEN_VERSION = 'v2';
const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 30;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`public-invoice:${payload}`)
    .digest('base64url');
}

export function createPublicInvoiceToken(
  invoiceId: string,
  secret: string,
  ttlSeconds = DEFAULT_TTL_SECONDS,
  nowMs = Date.now(),
): string {
  if (!UUID_REGEX.test(invoiceId)) {
    throw new Error('Public invoice tokens require a UUID invoice id');
  }
  const expiresAt = Math.floor(nowMs / 1000) + ttlSeconds;
  const encodedId = Buffer.from(invoiceId, 'utf8').toString('base64url');
  const signedPayload = `${TOKEN_VERSION}${TOKEN_SEPARATOR}${encodedId}${TOKEN_SEPARATOR}${expiresAt}`;
  return `${signedPayload}${TOKEN_SEPARATOR}${sign(signedPayload, secret)}`;
}

export function verifyPublicInvoiceToken(
  token: string,
  secret: string,
  nowMs = Date.now(),
): string | null {
  const parts = token.split(TOKEN_SEPARATOR);
  if (parts.length !== 4) return null;
  const [version, payload, expiresAtRaw, providedSignature] = parts;
  if (
    version !== TOKEN_VERSION ||
    !payload ||
    !expiresAtRaw ||
    !providedSignature
  ) {
    return null;
  }
  const expiresAt = Number(expiresAtRaw);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(nowMs / 1000)) {
    return null;
  }

  let invoiceId: string;
  try {
    invoiceId = Buffer.from(payload, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  if (!UUID_REGEX.test(invoiceId)) return null;

  const signedPayload = `${version}${TOKEN_SEPARATOR}${payload}${TOKEN_SEPARATOR}${expiresAtRaw}`;
  const expectedSignature = sign(signedPayload, secret);
  const providedBuf = Buffer.from(providedSignature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(providedBuf, expectedBuf)) return null;

  return invoiceId;
}
