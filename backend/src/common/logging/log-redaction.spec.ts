import {
  formatLogEvent,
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
    expect(redacted.email).toBe('[REDACTED]');
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.authorization).toBe('[REDACTED]');
    expect(redacted.refreshToken).toBe('[REDACTED]');
    expect(redacted.cookie).toBe('[REDACTED]');
    expect(redacted.smtpPassword).toBe('[REDACTED]');
    expect(redacted.nested.accessToken).toBe('[REDACTED]');
    expect(redacted.nested.apiKey).toBe('[REDACTED]');
    expect(redacted.nested.note).toBe('Authorization: [REDACTED]');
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
    expect(
      sanitizeLogText(
        'Token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyLWlkIiwiaWF0IjoxNzAwMDAwMDAwfQ.signaturepayload12345 rejected',
      ),
    ).toContain('[REDACTED_JWT]');
  });

  it('redacts DATABASE_URL, E2E_DATABASE_URL, and PostgreSQL URI credentials', () => {
    const raw =
      'Connection failed for postgresql://dbadmin:SuperSecret123@rds.internal:5432/invoicexd';
    const sanitized = sanitizeLogText(raw);
    expect(sanitized).toBe(
      'Connection failed for postgresql://[REDACTED]@rds.internal:5432/invoicexd',
    );
    expect(sanitized).not.toContain('SuperSecret123');
    expect(sanitized).not.toContain('dbadmin');

    const nested = redactSensitiveData({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/app',
      E2E_DATABASE_URL: 'postgresql://user:pass@localhost:5432/app_test',
      nested: {
        databaseUrl: 'postgres://user:pass@localhost:5432/app',
        error: 'Error connecting to postgres://u:p@host:5432/db',
      },
    }) as Record<string, any>;

    expect(nested.DATABASE_URL).toBe('[REDACTED]');
    expect(nested.E2E_DATABASE_URL).toBe('[REDACTED]');
    expect(nested.nested.databaseUrl).toBe('[REDACTED]');
    expect(nested.nested.error).toBe(
      'Error connecting to postgres://[REDACTED]@host:5432/db',
    );
  });

  it('redacts personal data and secrets embedded in exception text and structured events', () => {
    expect(sanitizeLogText('SMTP failed for user@example.com with password=top-secret')).toBe(
      'SMTP failed for [REDACTED_EMAIL] with password=[REDACTED]',
    );
    const event = formatLogEvent({
      event: 'auth_error',
      email: 'user@example.com',
      message: 'Cookie: invoice_studio_refresh=refresh-secret',
    });
    expect(event).toContain('"email":"[REDACTED]"');
    expect(event).not.toContain('user@example.com');
    expect(event).not.toContain('refresh-secret');
  });
});
