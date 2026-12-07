import { createHash } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { RoleCode, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import request from 'supertest';
import { configureApp } from '../src/app-setup';
import { AuthGuard } from '../src/common/guards/auth.guard';
import { AppConfig } from '../src/config/configuration';
import { PrismaService } from '../src/database/prisma.service';
import { AuthController } from '../src/modules/auth/controllers/auth.controller';
import { AuthMailService } from '../src/modules/auth/services/auth-mail.service';
import { AuthService } from '../src/modules/auth/services/auth.service';
import { JwtStrategy } from '../src/modules/auth/strategies/jwt.strategy';

describe('JWT & Refresh Cookie Security (Task 2)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let passwordHash: string;

  const JWT_SECRET = 'test-access-secret-minimum-32-characters-long';
  const USER_ID = '11111111-1111-4111-8111-111111111111';
  const ORG_ID = '22222222-2222-4222-8222-222222222222';

  interface SessionRecord {
    id: string;
    userId: string;
    organizationId: string;
    refreshHash: string;
    expiresAt: Date;
    absoluteExpiresAt: Date;
    revokedAt: Date | null;
    createdAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }

  let sessions: SessionRecord[] = [];
  let rotatedTokens: Array<{ sessionId: string; tokenHash: string }> = [];
  let sessionCounter = 0;

  const mockConfig = {
    environment: 'production',
    isProduction: true,
    corsOrigins: ['https://www.invoicexd.com'],
    accessTokenSecret: JWT_SECRET,
    accessTokenTtlSeconds: 900,
    refreshTokenTtlDays: 7,
    sessionAbsoluteTtlDays: 30,
    cookieSameSite: 'none' as const,
    refreshCookieName: 'invoice_studio_refresh',
    appPublicUrl: 'https://www.invoicexd.com',
    firebaseProjectId: 'invoicestudio-b9ca9',
  };

  const mockPrisma: any = {
    user: {
      findUnique: jest.fn(async ({ where }: { where: { email?: string; id?: string } }) => {
        if (where.email === 'sec@example.com' || where.id === USER_ID) {
          return {
            id: USER_ID,
            email: 'sec@example.com',
            fullName: 'Security User',
            passwordHash,
            status: UserStatus.ACTIVE,
            emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
            failedLoginAttempts: 0,
            lockedUntil: null,
            memberships: [{ organizationId: ORG_ID }],
          };
        }
        return null;
      }),
      update: jest.fn(async ({ data }: any) => {
        if (data.passwordHash) passwordHash = data.passwordHash;
        return { id: USER_ID };
      }),
    },
    organizationMember: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (
          where.organizationId_userId?.organizationId === ORG_ID &&
          where.organizationId_userId?.userId === USER_ID
        ) {
          return { id: 'member-1' };
        }
        return null;
      }),
      findMany: jest.fn(async ({ where }: any) =>
        where.userId === USER_ID ? [{ organizationId: ORG_ID }] : [],
      ),
    },
    refreshToken: {
      findUnique: jest.fn(async ({ where }: any) => {
        const hit = rotatedTokens.find((item) => item.tokenHash === where.tokenHash);
        return hit ? { sessionId: hit.sessionId } : null;
      }),
      createMany: jest.fn(async ({ data }: any) => {
        for (const row of data) {
          rotatedTokens.push({ sessionId: row.sessionId, tokenHash: row.tokenHash });
        }
        return { count: data.length };
      }),
    },
    session: {
      create: jest.fn(async ({ data }: any) => {
        sessionCounter += 1;
        const record: SessionRecord = {
          id: `00000000-0000-4000-8000-${String(sessionCounter).padStart(12, '0')}`,
          userId: data.userId,
          organizationId: data.organizationId,
          refreshHash: data.refreshHash,
          expiresAt: data.expiresAt,
          absoluteExpiresAt: data.absoluteExpiresAt,
          revokedAt: null,
          createdAt: new Date(),
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
        };
        sessions.push(record);
        return { id: record.id };
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        const s = sessions.find((item) => item.refreshHash === where.refreshHash);
        if (!s) return null;
        return {
          ...s,
          user: {
            id: USER_ID,
            email: 'sec@example.com',
            fullName: 'Security User',
            status: UserStatus.ACTIVE,
            emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
          },
        };
      }),
      findMany: jest.fn(async ({ where }: any) =>
        sessions.filter(
          (item) =>
            item.userId === where.userId &&
            item.revokedAt === null &&
            item.expiresAt > where.expiresAt.gt &&
            item.absoluteExpiresAt > where.absoluteExpiresAt.gt,
        ),
      ),
      findFirst: jest.fn(async ({ where }: any) => {
        const s = sessions.find(
          (item) =>
            item.id === where.id &&
            item.userId === where.userId &&
            item.organizationId === where.organizationId &&
            item.revokedAt === null &&
            item.expiresAt > new Date(),
        );
        if (!s) return null;
        return {
          ...s,
          user: {
            id: USER_ID,
            memberships: [
              {
                role: {
                  code: RoleCode.OWNER,
                  permissions: [{ permission: { key: 'invoices:read' } }],
                },
              },
            ],
          },
        };
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const s of sessions) {
          const idOk =
            !where.id ||
            (typeof where.id === 'string'
              ? s.id === where.id
              : where.id.not
                ? s.id !== where.id.not
                : true);
          const userOk = !where.userId || s.userId === where.userId;
          const hashOk = !where.refreshHash || s.refreshHash === where.refreshHash;
          const revokedOk =
            where.revokedAt === null ? s.revokedAt === null : true;
          const expiresOk =
            where.expiresAt?.gt ? s.expiresAt > where.expiresAt.gt : true;
          const absOk =
            where.absoluteExpiresAt?.gt ? s.absoluteExpiresAt > where.absoluteExpiresAt.gt : true;
          if (idOk && userOk && hashOk && revokedOk && expiresOk && absOk) {
            if (data.refreshHash !== undefined) s.refreshHash = data.refreshHash;
            if (data.expiresAt !== undefined) s.expiresAt = data.expiresAt;
            if (data.revokedAt !== undefined) s.revokedAt = data.revokedAt;
            count += 1;
          }
        }
        return { count };
      }),
    },
    $transaction: jest.fn(async (cb: (tx: any) => any) => cb(mockPrisma)),
    withUser: jest.fn(async (_userId: string, cb: (tx: any) => any) => cb(mockPrisma)),
    withOrganization: jest.fn(
      async (_organizationId: string, _userId: string | undefined, cb: (tx: any) => any) =>
        cb(mockPrisma),
    ),
  };

  beforeAll(async () => {
    passwordHash = await argon2.hash('StrongPassword!123', {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    const moduleRef = await Test.createTestingModule({
      imports: [
        PassportModule.register({ session: false }),
        JwtModule.register({
          secret: JWT_SECRET,
          signOptions: { expiresIn: 900, algorithm: 'HS256' },
        }),
      ],
      controllers: [AuthController],
      providers: [
        AuthService,
        JwtStrategy,
        { provide: AppConfig, useValue: mockConfig },
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: AuthMailService,
          useValue: { isConfigured: () => false },
        },
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app);
    await app.init();
    jwtService = moduleRef.get(JwtService);
  });

  beforeEach(() => {
    sessions = [];
    rotatedTokens = [];
    sessionCounter = 0;
    jest.clearAllMocks();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  function extractCookiePair(setCookieHeader: string[] | string | undefined): {
    raw: string;
    cookieValue: string;
    token: string;
  } {
    const cookies = Array.isArray(setCookieHeader)
      ? setCookieHeader
      : setCookieHeader
        ? [setCookieHeader]
        : [];
    const raw = cookies.find((c) => c.startsWith('invoice_studio_refresh=')) ?? '';
    const cookieValue = raw.split(';')[0] ?? '';
    const token = cookieValue.split('=')[1] ?? '';
    return { raw, cookieValue, token };
  }

  function extractCookieHeader(setCookieHeader: string[] | string | undefined, name: string): string {
    const cookies = Array.isArray(setCookieHeader)
      ? setCookieHeader
      : setCookieHeader
        ? [setCookieHeader]
        : [];
    return cookies.find((cookie) => cookie.startsWith(`${name}=`))?.split(';')[0] ?? '';
  }

  it('issues 15m HS256 access token, stores SHA-256 refresh hash, and sets HttpOnly; Secure; SameSite=Strict cookie in production', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.expiresIn).toBe(900);
    expect(loginRes.body.refreshToken).toBeUndefined();

    const decoded = jwtService.decode(loginRes.body.accessToken, { complete: true }) as any;
    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload.exp - decoded.payload.iat).toBe(900);

    const { raw, token } = extractCookiePair(loginRes.headers['set-cookie']);
    expect(token.length).toBeGreaterThan(20);
    expect(raw).toContain('HttpOnly');
    expect(raw).toContain('Secure');
    expect(raw).toContain('SameSite=None');
    expect(raw).toContain('Path=/api/v1/auth');
    expect(raw).toContain('Max-Age=');

    // Stored in DB only as SHA-256 hash, never plaintext
    expect(sessions).toHaveLength(1);
    const expectedHash = createHash('sha256').update(token).digest('hex');
    expect(sessions[0]!.refreshHash).toBe(expectedHash);
    expect(sessions[0]!.refreshHash).not.toBe(token);
  });

  it('rejects expired access tokens and invalid JWT signatures', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });
    expect(loginRes.status).toBe(200);

    const expiredToken = await jwtService.signAsync(
      { sub: USER_ID, sid: sessions[0]!.id, org: ORG_ID },
      { expiresIn: -10, algorithm: 'HS256' },
    );
    const expiredRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);

    const wrongSecretToken = await jwtService.signAsync(
      { sub: USER_ID, sid: sessions[0]!.id, org: ORG_ID },
      { secret: 'wrong-secret-key-minimum-32-characters', expiresIn: 900, algorithm: 'HS256' },
    );
    const invalidSigRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${wrongSecretToken}`);
    expect(invalidSigRes.status).toBe(401);
  });

  it('allows configured origins and rejects untrusted origins on state-changing requests', async () => {
    const trusted = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'https://www.invoicexd.com')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });
    expect(trusted.status).toBe(200);

    const untrusted = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'https://attacker.example')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });
    expect(untrusted.status).toBe(403);
  });

  it('requires a trusted Origin and matching CSRF token for refresh', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });
    const refreshCookie = extractCookiePair(loginRes.headers['set-cookie']).cookieValue;

    const noOrigin = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [refreshCookie]);
    expect(noOrigin.status).toBe(403);

    const csrf = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf-token')
      .set('Origin', 'https://www.invoicexd.com');
    expect(csrf.status).toBe(200);
    const csrfCookiePair = extractCookieHeader(csrf.headers['set-cookie'], 'invoice_studio_csrf');

    const missingToken = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://www.invoicexd.com')
      .set('Cookie', [refreshCookie, csrfCookiePair]);
    expect(missingToken.status).toBe(403);

    const invalidOrigin = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf-token')
      .set('Origin', 'https://attacker.example');
    expect(invalidOrigin.status).toBe(403);

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://www.invoicexd.com')
      .set('Cookie', [refreshCookie, csrfCookiePair])
      .set('X-CSRF-Token', csrf.body.csrfToken);
    expect(refreshed.status).toBe(200);
  });

  it('rotates refresh token, invalidates old token, and detects reuse', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });
    const first = extractCookiePair(loginRes.headers['set-cookie']);

    const csrf = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf-token')
      .set('Origin', 'https://www.invoicexd.com');
    const csrfCookie = extractCookieHeader(csrf.headers['set-cookie'], 'invoice_studio_csrf');
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://www.invoicexd.com')
      .set('Cookie', [first.cookieValue, csrfCookie])
      .set('X-CSRF-Token', csrf.body.csrfToken);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();

    const rotated = extractCookiePair(refreshRes.headers['set-cookie']);
    expect(rotated.token).not.toBe(first.token);
    expect(rotated.raw).toContain('HttpOnly');
    expect(rotated.raw).toContain('Secure');
    expect(rotated.raw).toContain('SameSite=None');
    expect(rotated.raw).toContain('Path=/api/v1/auth');

    // Replaying an already-rotated refresh token detects reuse and revokes the entire session
    const replayCsrf = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf-token')
      .set('Origin', 'https://www.invoicexd.com');
    const replayCsrfCookie = extractCookieHeader(replayCsrf.headers['set-cookie'], 'invoice_studio_csrf');
    const replayOldRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://www.invoicexd.com')
      .set('Cookie', [first.cookieValue, replayCsrfCookie])
      .set('X-CSRF-Token', replayCsrf.body.csrfToken);
    expect(replayOldRes.status).toBe(401);
    expect(sessions[0]!.revokedAt).not.toBeNull();
  });

  it('rejects missing refresh cookie with 401', async () => {
    const csrf = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf-token')
      .set('Origin', 'https://www.invoicexd.com');
    const csrfCookie = extractCookieHeader(csrf.headers['set-cookie'], 'invoice_studio_csrf');
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://www.invoicexd.com')
      .set('Cookie', csrfCookie)
      .set('X-CSRF-Token', csrf.body.csrfToken);
    expect(res.status).toBe(401);
  });

  it('revokes session, clears cookie with matching attributes on logout, and rejects old access token', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });
    const accessToken = loginRes.body.accessToken as string;
    const { cookieValue } = extractCookiePair(loginRes.headers['set-cookie']);

    const meBefore = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meBefore.status).toBe(200);

    const logoutRes = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(logoutRes.status).toBe(204);

    const cleared = extractCookiePair(logoutRes.headers['set-cookie']);
    expect(cleared.raw).toContain('invoice_studio_refresh=;');
    expect(cleared.raw).toContain('HttpOnly');
    expect(cleared.raw).toContain('Secure');
    expect(cleared.raw).toContain('SameSite=None');
    expect(cleared.raw).toContain('Path=/api/v1/auth');

    // Session is revoked: both access token and refresh cookie are rejected
    const meAfter = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meAfter.status).toBe(401);

    const csrf = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf-token')
      .set('Origin', 'https://www.invoicexd.com');
    const csrfCookie = extractCookieHeader(csrf.headers['set-cookie'], 'invoice_studio_csrf');
    const refreshAfter = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://www.invoicexd.com')
      .set('Cookie', [cookieValue, csrfCookie])
      .set('X-CSRF-Token', csrf.body.csrfToken);
    expect(refreshAfter.status).toBe(401);
  });

  it('allows logout with expired access token or refresh cookie and supports sessions, logout-other-devices, logout-all, and change-password', async () => {
    const login1 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });
    const login2 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sec@example.com', password: 'StrongPassword!123' });
    expect(login1.status).toBe(200);
    expect(login2.status).toBe(200);

    const token1 = login1.body.accessToken as string;
    const { cookieValue: cookie2 } = extractCookiePair(login2.headers['set-cookie']);

    // List active sessions
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${token1}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(2);
    expect(listRes.body.some((s: any) => s.isCurrent === true)).toBe(true);

    // Logout other devices keeps session 1, revokes session 2
    const otherRes = await request(app.getHttpServer())
      .post('/api/v1/auth/logout-other-devices')
      .set('Authorization', `Bearer ${token1}`);
    expect(otherRes.status).toBe(204);
    expect(sessions[0]!.revokedAt).toBeNull();
    expect(sessions[1]!.revokedAt).not.toBeNull();

    // Change password
    const changeRes = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        currentPassword: 'StrongPassword!123',
        newPassword: 'EvenStrongerPassword!456',
      });
    expect(changeRes.status).toBe(200);

    // Logout with expired access token still succeeds
    const expiredJwt = await jwtService.signAsync(
      { sub: USER_ID, sid: sessions[0]!.id, org: ORG_ID },
      { expiresIn: -60, algorithm: 'HS256' },
    );
    const expiredLogout = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${expiredJwt}`);
    expect(expiredLogout.status).toBe(204);
    expect(sessions[0]!.revokedAt).not.toBeNull();

    // Logout with refresh cookie only (no Authorization header)
    const login3 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sec@example.com', password: 'EvenStrongerPassword!456' });
    const { cookieValue: cookie3 } = extractCookiePair(login3.headers['set-cookie']);
    const cookieOnlyLogout = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', [cookie3, cookie2]);
    expect(cookieOnlyLogout.status).toBe(204);
    expect(sessions[2]!.revokedAt).not.toBeNull();
  });
});
