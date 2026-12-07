import type { NextFunction, Request, Response } from 'express';
import { CSRF_COOKIE_NAME, createOriginCsrfMiddleware } from './origin-csrf.middleware';

function invoke(options: {
  method?: string;
  path?: string;
  origin?: string;
  cookie?: string;
  csrfHeader?: string;
}) {
  const next = jest.fn() as NextFunction;
  const status = jest.fn().mockReturnThis();
  const json = jest.fn();
  const req = {
    method: options.method ?? 'POST',
    path: options.path ?? '/api/v1/auth/login',
    cookies: options.cookie ? { [CSRF_COOKIE_NAME]: options.cookie } : {},
    get: (name: string) => name === 'origin' ? options.origin : name === 'x-csrf-token' ? options.csrfHeader : undefined,
  } as unknown as Request;
  const res = { status, json } as unknown as Response;
  createOriginCsrfMiddleware(new Set(['https://app.example.com']))(req, res, next);
  return { next, status, json };
}

describe('origin and CSRF middleware', () => {
  it('allows a trusted origin on a state-changing request', () => {
    const { next } = invoke({ origin: 'https://app.example.com' });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('rejects an untrusted origin with 403', () => {
    const { next, status } = invoke({ origin: 'https://attacker.example' });
    expect(status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('permits a no-Origin non-cookie request outside refresh routes', () => {
    const { next } = invoke({ path: '/api/v1/invoices' });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('rejects refresh when Origin is missing', () => {
    const { status, next } = invoke({ path: '/api/v1/auth/refresh' });
    expect(status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('requires a matching double-submit CSRF cookie and header for refresh', () => {
    const token = 'a'.repeat(64);
    expect(invoke({
      path: '/api/v1/auth/refresh',
      origin: 'https://app.example.com',
      cookie: token,
      csrfHeader: token,
    }).next).toHaveBeenCalledTimes(1);

    const invalid = invoke({
      path: '/api/v1/auth/refresh',
      origin: 'https://app.example.com',
      cookie: token,
      csrfHeader: 'b'.repeat(64),
    });
    expect(invalid.status).toHaveBeenCalledWith(403);
    expect(invalid.next).not.toHaveBeenCalled();
  });
});
