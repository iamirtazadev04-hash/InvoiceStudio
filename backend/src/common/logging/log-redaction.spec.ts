import {
  redactSensitiveData,
  resolveCorrelationId,
  sanitizeLogText,
  sanitizeUrlPath,
} from './log-redaction';

describe('log-redaction (P2)', () => {
  it('accepts valid correlation IDs and rejects invalid/malicious ones', () => {
    expect(resolveCorrelationId('req-abc_12345')).toBe('req-abc_12345');

    const invalidInputs = [
      undefined,
      '',
      'short',
      'a'.repeat(65),
      'bad\r\nX-Injected: true',
      '<script>alert(1)</script>',
      'has spaces in id',
    ];
    for (const bad of invalidInputs) {
      const resolved = resolveCorrelationId(bad);
      expect(resolved).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
      expect(resolved).not.toBe(bad);
    }
  });

  it('redacts sensitive fields recursively', () => {
    const input = {
      email: 'user@example.com',
      password: 'my-secret-password',
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
      refreshToken: 'rt_123456',
      cookie: 'invoice_studio_refresh=secret',
      smtpPassword: 'app-password',
      nested: {
        accessToken: 'jwt-token',
        apiKey: 'sk_live_123',
        note: 'Authorization: Bearer my.secret.jwt',
      },
    };

    const redacted = redactSensitiveData(input) as Record<string, any>;
    expect(redacted.email).toBe('user@example.com');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.authorization).toBe('[REDACTED]');
    expect(redacted.refreshToken).toBe('[REDACTED]');
    expect(redacted.cookie).toBe('[REDACTED]');
    expect(redacted.smtpPassword).toBe('[REDACTED]');
    expect(redacted.nested.accessToken).toBe('[REDACTED]');
    expect(redacted.nested.apiKey).toBe('[REDACTED]');
    expect(redacted.nested.note).toBe('Authorization: Bearer [REDACTED]');
  });

  it('redacts public invoice tokens and sensitive query params from URLs', () => {
    expect(sanitizeUrlPath('/api/v1/public/invoices/tok_secret_123')).toBe(
      '/api/v1/public/invoices/[REDACTED]',
    );
    expect(
      sanitizeUrlPath('/api/v1/auth/verify?token=abc123&mode=email'),
    ).toBe('/api/v1/auth/verify?token=%5BREDACTED%5D&mode=email');
    expect(sanitizeLogText('Bearer abc.def.ghi failed')).toBe(
      'Bearer [REDACTED] failed',
    );
  });
});
