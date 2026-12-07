import { createHmac } from 'node:crypto';
import {
  createPublicInvoiceToken,
  verifyPublicInvoiceTokenClaims,
  verifyPublicInvoiceToken,
} from './public-invoice-token';

describe('public invoice tokens', () => {
  const invoiceId = '123e4567-e89b-42d3-a456-426614174000';
  const secret = 'a'.repeat(32);
  const now = 1_800_000_000_000;

  it('round-trips a signed invoice id', () => {
    const token = createPublicInvoiceToken(invoiceId, secret, 3600, now);
    expect(verifyPublicInvoiceToken(token, secret, now)).toBe(invoiceId);
    expect(verifyPublicInvoiceTokenClaims(token, secret, now)).toEqual({
      invoiceId,
      linkVersion: 0,
    });
  });

  it('round-trips a rotated public-link version', () => {
    const token = createPublicInvoiceToken(invoiceId, secret, 3600, now, 4);

    expect(verifyPublicInvoiceTokenClaims(token, secret, now)).toEqual({
      invoiceId,
      linkVersion: 4,
    });
  });

  it('accepts existing version-2 links as link version zero', () => {
    const encodedId = Buffer.from(invoiceId).toString('base64url');
    const payload = `v2.${encodedId}.1800003600`;
    const signature = createHmac('sha256', secret)
      .update(`public-invoice:${payload}`)
      .digest('base64url');

    expect(
      verifyPublicInvoiceTokenClaims(`${payload}.${signature}`, secret, now),
    ).toEqual({ invoiceId, linkVersion: 0 });
  });

  it('rejects expired tokens', () => {
    const token = createPublicInvoiceToken(invoiceId, secret, 3600, now);
    expect(
      verifyPublicInvoiceToken(token, secret, now + 3_600_001),
    ).toBeNull();
  });

  it('rejects tampered tokens', () => {
    const token = createPublicInvoiceToken(invoiceId, secret, 3600, now);
    const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a');
    expect(verifyPublicInvoiceToken(tampered, secret, now)).toBeNull();
  });

  it('rejects legacy tokens without an expiry', () => {
    expect(verifyPublicInvoiceToken(`${invoiceId}.signature`, secret, now)).toBeNull();
  });
});
