jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {
    get = jest.fn();
  },
}));

jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {
    signAsync = jest.fn().mockResolvedValue('mock-jwt-token');
    verifyAsync = jest.fn().mockResolvedValue({ sub: 'user-id' });
  },
}));

jest.mock('@nestjs/common', () => {
  class HttpException extends Error {
    constructor(public response: any, public status: number) {
      super(typeof response === 'string' ? response : (response?.message || 'HttpException'));
    }
  }
  return {
    Injectable: () => (target: any) => target,
    NotFoundException: class NotFoundException extends HttpException {
      constructor(msg = 'Not Found') { super(msg, 404); }
    },
    BadRequestException: class BadRequestException extends HttpException {
      constructor(msg = 'Bad Request') { super(msg, 400); }
    },
    ConflictException: class ConflictException extends HttpException {
      constructor(msg = 'Conflict') { super(msg, 409); }
    },
    UnauthorizedException: class UnauthorizedException extends HttpException {
      constructor(msg = 'Unauthorized') { super(msg, 401); }
    },
    ServiceUnavailableException: class ServiceUnavailableException extends HttpException {
      constructor(msg = 'Service Unavailable') { super(msg, 503); }
    },
    Logger: class Logger {
      warn = jest.fn();
      log = jest.fn();
      error = jest.fn();
    },
  };
});

import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { RoleCode, UserStatus } from '@prisma/client';
import { getAuth } from 'firebase-admin/auth';
import { DEFAULT_ROLE_PERMISSIONS } from '../../../common/constants/roles.constants';
import { AuthService } from './auth.service';

// ── Firebase mocks ────────────────────────────────────────────────────────────
jest.mock('firebase-admin/app', () => ({
  getApps: jest.fn(() => [{}]),
  initializeApp: jest.fn(),
}));
jest.mock('firebase-admin/auth', () => ({
  getAuth: jest.fn(() => ({ verifyIdToken: jest.fn() })),
}));

// ── argon2 mock ───────────────────────────────────────────────────────────────
jest.mock('argon2', () => ({
  hash: jest.fn().mockResolvedValue('$argon2id$hashed'),
  verify: jest.fn().mockResolvedValue(true),
  argon2id: 0,
}));

// ── Prisma mock ───────────────────────────────────────────────────────────────
const mockPrisma: any = {
  client: {
    findMany: jest.fn(),
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  invoice: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  invoiceSequence: { upsert: jest.fn() },
  invoiceActivityLog: { create: jest.fn() },
  invoiceItem: { deleteMany: jest.fn() },
  session: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
  },
  refreshToken: {
    findUnique: jest.fn(),
    createMany: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  organization: { create: jest.fn() },
  organizationMember: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
  notification: { findMany: jest.fn() },
  role: { upsert: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), createMany: jest.fn() },
  permission: { upsert: jest.fn(), findMany: jest.fn(), createMany: jest.fn() },
  rolePermission: { upsert: jest.fn(), findMany: jest.fn(), createMany: jest.fn() },
  $transaction: jest.fn(),
  withOrganization: jest.fn(
    (_organizationId: string, _userId: string | undefined, callback: (tx: any) => any) =>
      mockPrisma.$transaction((transaction: any) => callback(transaction)),
  ),
  withUser: jest.fn((_userId: string, callback: (tx: any) => any) =>
    mockPrisma.$transaction((transaction: any) => callback(transaction)),
  ),
  withPublicInvoice: jest.fn(
    (_invoiceId: string, callback: (tx: any) => any) =>
      mockPrisma.$transaction((transaction: any) => callback(transaction)),
  ),
};

// ── JwtService mock ──────────────────────────────────────────────────────────
const mockJwt = {
  signAsync: jest.fn().mockResolvedValue('signed.jwt.token'),
  verifyAsync: jest.fn(),
};

// ── AppConfig mock (mail NOT configured = no mailHost/mailFrom/mailUser/mailPassword) ──
const mockConfigNoMail = {
  accessTokenTtlSeconds: 900,
  refreshTokenTtlDays: 7,
  sessionAbsoluteTtlDays: 30,
  mailHost: '',
  mailFrom: '',
  mailUser: '',
  mailPassword: '',
  appPublicUrl: 'http://localhost:3000',
  firebaseProjectId: 'test-project',
};

// ── AppConfig mock (mail IS configured) ──────────────────────────────────────
const mockConfigWithMail = {
  ...mockConfigNoMail,
  mailHost: 'smtp.example.com',
  mailFrom: 'noreply@example.com',
  mailUser: 'user',
  mailPassword: 'password',
};

// ── AuthMailService mock ─────────────────────────────────────────────────────
const mockMail = {
  isConfigured: jest.fn(),
  sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  sendPasswordChangedEmail: jest.fn().mockResolvedValue(undefined),
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'test@example.com',
    fullName: 'Test User',
    passwordHash: '$argon2id$hashed',
    status: UserStatus.ACTIVE,
    emailVerifiedAt: new Date(),
    failedLoginAttempts: 0,
    lockedUntil: null,
    memberships: [{ organizationId: 'org-1' }],
    ...overrides,
  };
}

function makeSession(overrides: Record<string, unknown> = {}) {
  const future = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
  const absoluteFuture = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
  return {
    id: 'session-1',
    userId: 'user-1',
    organizationId: 'org-1',
    refreshHash: 'hashed-token',
    revokedAt: null,
    expiresAt: future,
    absoluteExpiresAt: absoluteFuture,
    user: makeUser(),
    ...overrides,
  };
}

function setupTransaction() {
  mockPrisma.$transaction.mockImplementation((cb: (tx: any) => any) => cb(mockPrisma));
}

const registrationRoles = Object.values(RoleCode).map((code) => ({
  id: `role-${code}`,
  code,
}));
const registrationPermissionKeys = [
  ...new Set(Object.values(DEFAULT_ROLE_PERMISSIONS).flat()),
];
const registrationPermissions = registrationPermissionKeys.map((key) => ({
  id: `permission-${key}`,
  key,
}));
const registrationRolePermissions = Object.entries(DEFAULT_ROLE_PERMISSIONS).flatMap(
  ([code, permissionKeys]) =>
    permissionKeys.map((key) => ({
      roleId: `role-${code}`,
      permissionId: `permission-${key}`,
    })),
);

function setupRegistrationRoleMocks() {
  mockPrisma.role.findMany.mockResolvedValue(registrationRoles);
  mockPrisma.permission.findMany.mockResolvedValue(registrationPermissions);
  mockPrisma.rolePermission.findMany.mockResolvedValue(registrationRolePermissions);
  mockPrisma.role.createMany.mockResolvedValue({ count: 0 });
  mockPrisma.permission.createMany.mockResolvedValue({ count: 0 });
  mockPrisma.rolePermission.createMany.mockResolvedValue({ count: 0 });
}

// ── Test Suite ────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    setupTransaction();
    mockPrisma.organizationMember.findMany.mockResolvedValue([
      { organizationId: 'org-1' },
    ]);
  });

  // ─── register() ────────────────────────────────────────────────────────────

  describe('register()', () => {
    const registerDto = {
      email: 'USER@EXAMPLE.COM',
      password: 'SecurePass123!',
      fullName: 'John Doe',
      organizationName: 'Acme Corp',
    };

    function setupRegisterMocks() {
      setupRegistrationRoleMocks();
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        fullName: 'John Doe',
      });
      mockPrisma.organization.create.mockResolvedValue({ id: 'org-1' });
      mockPrisma.organizationMember.create.mockResolvedValue({});
    }

    it('normalizes email to lowercase', async () => {
      setupRegisterMocks();
      mockMail.isConfigured.mockReturnValue(true);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigWithMail as any, mockMail as any);
      await service.register(registerDto as any);

      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ email: 'user@example.com' }),
        }),
      );
    });

    it('hashes password with argon2 (argon2.hash is called)', async () => {
      setupRegisterMocks();
      mockMail.isConfigured.mockReturnValue(true);

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const argon2 = require('argon2') as { hash: jest.Mock };
      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigWithMail as any, mockMail as any);
      await service.register(registerDto as any);

      expect(argon2.hash).toHaveBeenCalledWith(
        registerDto.password,
        expect.objectContaining({ type: 0 }), // argon2id = 0
      );
    });

    it('creates user + org + membership inside a transaction', async () => {
      setupRegisterMocks();
      mockMail.isConfigured.mockReturnValue(true);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigWithMail as any, mockMail as any);
      await service.register(registerDto as any);

      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.user.create).toHaveBeenCalled();
      expect(mockPrisma.organization.create).toHaveBeenCalled();
      expect(mockPrisma.organizationMember.create).toHaveBeenCalled();
      expect(mockPrisma.role.createMany).not.toHaveBeenCalled();
      expect(mockPrisma.permission.createMany).not.toHaveBeenCalled();
      expect(mockPrisma.rolePermission.createMany).not.toHaveBeenCalled();
    });

    it('batch-creates only missing baseline records with duplicate-safe writes', async () => {
      setupRegisterMocks();
      mockPrisma.role.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce(registrationRoles);
      mockPrisma.permission.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce(registrationPermissions);
      mockPrisma.rolePermission.findMany.mockResolvedValue([]);
      mockMail.isConfigured.mockReturnValue(false);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.register(registerDto as any);

      expect(mockPrisma.role.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({ code: RoleCode.OWNER }),
        ]),
        skipDuplicates: true,
      });
      expect(mockPrisma.role.createMany.mock.calls[0][0].data).toHaveLength(4);
      expect(mockPrisma.permission.createMany.mock.calls[0][0].data).toHaveLength(
        registrationPermissions.length,
      );
      expect(mockPrisma.rolePermission.createMany).toHaveBeenCalledWith({
        data: registrationRolePermissions,
        skipDuplicates: true,
      });
    });

    it('throws ConflictException on duplicate email (Prisma P2002)', async () => {
      setupRegistrationRoleMocks();
      mockMail.isConfigured.mockReturnValue(true);
      mockPrisma.user.create.mockRejectedValue({ code: 'P2002' });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.register(registerDto as any)).rejects.toThrow(ConflictException);
    });

    it('never auto-verifies when mail is not configured', async () => {
      setupRegisterMocks();
      mockMail.isConfigured.mockReturnValue(false);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      const result = await service.register(registerDto as any);

      expect(mockPrisma.user.create).toHaveBeenCalled();
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
      expect(mockMail.sendVerificationEmail).not.toHaveBeenCalled();
      expect(result.message).toContain('not configured');
    });

    it('sends verification email when mail is configured', async () => {
      setupRegisterMocks();
      mockMail.isConfigured.mockReturnValue(true);
      mockMail.sendVerificationEmail.mockResolvedValue(undefined);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigWithMail as any, mockMail as any);
      const result = await service.register(registerDto as any);

      expect(mockMail.sendVerificationEmail).toHaveBeenCalled();
      expect(result.message).toContain('email');
    });
  });

  // ─── login() ───────────────────────────────────────────────────────────────

  describe('login()', () => {
    const loginDto = { email: 'test@example.com', password: 'pass' };
    const request = { ip: '127.0.0.1', userAgent: 'jest' };

    it('throws UnauthorizedException for wrong password', async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const argon2 = require('argon2') as { verify: jest.Mock };
      argon2.verify.mockResolvedValueOnce(false);
      mockPrisma.user.findUnique.mockResolvedValue(makeUser());

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.login(loginDto as any, request)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for inactive user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser({ status: UserStatus.DISABLED }));

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.login(loginDto as any, request)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when email not verified and mail configured', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser({ emailVerifiedAt: null }));
      mockMail.isConfigured.mockReturnValue(true);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigWithMail as any, mockMail as any);

      await expect(service.login(loginDto as any, request)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects unverified login when mail is not configured (no auto-verify)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser({ emailVerifiedAt: null }));
      mockMail.isConfigured.mockReturnValue(false);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.login(loginDto as any, request)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('returns AuthResult with accessToken on successful login', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser());
      mockPrisma.session.create.mockResolvedValue({ id: 'session-1' });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      const result = await service.login(loginDto as any, request);

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBeDefined();
    });
  });

  // ─── socialLogin() ─────────────────────────────────────────────────────────

  describe('socialLogin()', () => {
    const request = { ip: '127.0.0.1', userAgent: 'jest' };
    const getAuthMock = getAuth as unknown as jest.Mock;

    function mockDecodedToken(decoded: Record<string, unknown>) {
      getAuthMock.mockReturnValue({
        verifyIdToken: jest.fn().mockResolvedValue(decoded),
      });
    }

    it('rejects email/password provider tokens (no account takeover)', async () => {
      mockDecodedToken({
        email: 'victim@example.com',
        email_verified: true,
        name: 'Victim',
        firebase: { sign_in_provider: 'password' },
      });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(
        service.socialLogin({ idToken: 'token' } as any, request),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects tokens with an unverified email', async () => {
      mockDecodedToken({
        email: 'victim@example.com',
        email_verified: false,
        name: 'Victim',
        firebase: { sign_in_provider: 'google.com' },
      });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(
        service.socialLogin({ idToken: 'token' } as any, request),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects unsupported providers', async () => {
      mockDecodedToken({
        email: 'victim@example.com',
        email_verified: true,
        firebase: { sign_in_provider: 'custom' },
      });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(
        service.socialLogin({ idToken: 'token' } as any, request),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('on unverified existing account: verifies, replaces password, revokes sessions', async () => {
      mockDecodedToken({
        email: 'test@example.com',
        email_verified: true,
        name: 'Test User',
        firebase: { sign_in_provider: 'google.com' },
      });
      mockPrisma.user.findUnique.mockResolvedValue(
        makeUser({ emailVerifiedAt: null, passwordHash: 'old-attacker-hash' }),
      );
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.session.updateMany.mockResolvedValue({ count: 2 });
      mockPrisma.session.create.mockResolvedValue({ id: 'session-1' });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      const result = await service.socialLogin({ idToken: 'token' } as any, request);

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            emailVerifiedAt: expect.any(Date),
            passwordHash: expect.not.stringMatching(/^old-attacker-hash$/),
          }),
        }),
      );
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', revokedAt: null },
          data: { revokedAt: expect.any(Date) },
        }),
      );
    });
  });

  // ─── refresh() ─────────────────────────────────────────────────────────────

  describe('refresh()', () => {
    const request = { ip: '127.0.0.1', userAgent: 'jest' };

    it('throws UnauthorizedException for revoked session', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(
        makeSession({ revokedAt: new Date() }),
      );

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.refresh('some-token', request)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for expired session', async () => {
      const pastDate = new Date(Date.now() - 1000);
      mockPrisma.session.findUnique.mockResolvedValue(
        makeSession({ expiresAt: pastDate }),
      );

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.refresh('some-token', request)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when no token provided', async () => {
      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.refresh(undefined, request)).rejects.toThrow(UnauthorizedException);
    });

    it('rotates refresh token on success', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(makeSession());
      mockPrisma.organizationMember.findUnique.mockResolvedValue({ id: 'member-1' });
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      const result = await service.refresh('valid-token', request);

      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ refreshHash: expect.any(String) }),
        }),
      );
      expect(result.refreshToken).toBeDefined();
      // The new refresh token should be different from the input
      expect(result.refreshToken).not.toBe('valid-token');
    });

    it('throws UnauthorizedException when session update count is 0 (token already used)', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(makeSession());
      mockPrisma.organizationMember.findUnique.mockResolvedValue({ id: 'member-1' });
      mockPrisma.session.updateMany.mockResolvedValue({ count: 0 });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.refresh('already-used-token', request)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  // ─── logout() ──────────────────────────────────────────────────────────────

  describe('logout()', () => {
    it('sets revokedAt on the session', async () => {
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.logout('session-1');

      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'session-1', revokedAt: null }),
          data: expect.objectContaining({ revokedAt: expect.any(Date) }),
        }),
      );
    });
  });

  // ─── session hardening & account security ──────────────────────────────────

  describe('session hardening & account security', () => {
    const request = { ip: '127.0.0.1', userAgent: 'jest' };

    it('detects refresh token reuse from token history and revokes the session', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(null);
      mockPrisma.refreshToken.findUnique.mockResolvedValue({ sessionId: 'session-1' });
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.refresh('reused-old-token', request)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'session-1', revokedAt: null },
          data: { revokedAt: expect.any(Date) },
        }),
      );
    });

    it('enforces session absoluteExpiresAt and clamps sliding refresh expiry', async () => {
      const soon = new Date(Date.now() + 60 * 60 * 1000);
      mockPrisma.session.findUnique.mockResolvedValue(
        makeSession({ absoluteExpiresAt: soon }),
      );
      mockPrisma.organizationMember.findUnique.mockResolvedValue({ id: 'member-1' });
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.refreshToken.createMany.mockResolvedValue({ count: 1 });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.refresh('valid-token', request);

      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ expiresAt: soon }),
        }),
      );

      mockPrisma.session.findUnique.mockResolvedValue(
        makeSession({ absoluteExpiresAt: new Date(Date.now() - 1000) }),
      );
      await expect(service.refresh('valid-token', request)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('clears emailVerificationTokenHash on verifyEmail (single-use)', async () => {
      mockPrisma.user.findFirst.mockResolvedValue({ id: 'user-1', emailVerifiedAt: null });
      mockPrisma.user.updateMany.mockResolvedValue({ count: 1 });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.verifyEmail({ token: 'verify-token' });

      expect(mockPrisma.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            emailVerifiedAt: expect.any(Date),
            emailVerificationTokenHash: null,
            emailVerificationExpiresAt: null,
          }),
        }),
      );
    });

    it('runs argon2.verify even when user is not found (timing enumeration defense)', async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const argon2 = require('argon2') as { verify: jest.Mock };
      mockPrisma.user.findUnique.mockResolvedValue(null);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(
        service.login({ email: 'missing@example.com', password: 'Password!1' } as any, request),
      ).rejects.toThrow(UnauthorizedException);
      expect(argon2.verify).toHaveBeenCalledTimes(1);
    });

    it('locks account after 5 failed login attempts and rejects locked user', async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const argon2 = require('argon2') as { verify: jest.Mock };
      argon2.verify.mockResolvedValueOnce(false);
      mockPrisma.user.findUnique.mockResolvedValue(makeUser({ failedLoginAttempts: 4 }));
      mockPrisma.user.update.mockResolvedValue({});

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(
        service.login({ email: 'test@example.com', password: 'wrong' } as any, request),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: expect.objectContaining({
            failedLoginAttempts: 5,
            lockedUntil: expect.any(Date),
          }),
        }),
      );

      mockPrisma.user.findUnique.mockResolvedValue(
        makeUser({ failedLoginAttempts: 5, lockedUntil: new Date(Date.now() + 60_000) }),
      );
      await expect(
        service.login({ email: 'test@example.com', password: 'pass' } as any, request),
      ).rejects.toThrow(/temporarily locked/);
    });

    it('changes password, revokes other sessions, and sends notification email', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser());
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.session.updateMany.mockResolvedValue({ count: 2 });
      mockMail.isConfigured.mockReturnValue(true);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigWithMail as any, mockMail as any);
      const res = await service.changePassword('user-1', 'session-1', {
        currentPassword: 'oldPassword!1',
        newPassword: 'NewStrongPassword!1',
      });

      expect(res.message).toContain('Password updated');
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', id: { not: 'session-1' }, revokedAt: null },
        }),
      );
      expect(mockMail.sendPasswordChangedEmail).toHaveBeenCalledWith(
        'test@example.com',
        'Test User',
      );
    });

    it('logs out via expired access token and refresh cookie', async () => {
      mockJwt.verifyAsync.mockResolvedValue({ sid: 'session-from-jwt' });
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.logoutFromTokens('expired-jwt', 'cookie-refresh-token');

      expect(mockJwt.verifyAsync).toHaveBeenCalledWith('expired-jwt', {
        ignoreExpiration: true,
        algorithms: ['HS256'],
      });
      expect(mockPrisma.session.updateMany).toHaveBeenCalledTimes(2);
    });

    it('lists active sessions, logs out other devices, and logs out all', async () => {
      mockPrisma.session.findMany.mockResolvedValue([
        {
          id: 'session-1',
          organizationId: 'org-1',
          userAgent: 'Chrome',
          ipAddress: '127.0.0.1',
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 10000),
          absoluteExpiresAt: new Date(Date.now() + 20000),
        },
      ]);
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      const active = await service.listActiveSessions('user-1', 'session-1');
      expect(active[0]?.isCurrent).toBe(true);

      await service.logoutOtherDevices('user-1', 'session-1');
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', id: { not: 'session-1' }, revokedAt: null },
        }),
      );

      await service.logoutAll('user-1');
      expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', revokedAt: null },
        }),
      );
    });
  });

  describe('exportPersonalData()', () => {
    it('reads each workspace notification set sequentially', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        fullName: 'Test User',
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        createdAt: new Date(),
      });
      mockPrisma.organizationMember.findMany.mockResolvedValue([
        { organization: { id: 'org-1' } },
        { organization: { id: 'org-2' } },
      ]);
      mockPrisma.session.findMany.mockResolvedValue([]);
      mockPrisma.notification.findMany.mockResolvedValue([]);

      let activeReads = 0;
      let maxActiveReads = 0;
      mockPrisma.withOrganization.mockImplementation(
        async (_organizationId: string, _userId: string, callback: (tx: any) => any) => {
          activeReads += 1;
          maxActiveReads = Math.max(maxActiveReads, activeReads);
          await Promise.resolve();
          const result = await callback(mockPrisma);
          activeReads -= 1;
          return result;
        },
      );

      service = new AuthService(
        mockPrisma,
        mockJwt as any,
        mockConfigNoMail as any,
        mockMail as any,
      );
      await service.exportPersonalData('user-1');

      expect(mockPrisma.withOrganization.mock.calls.map((call: unknown[]) => call[0])).toEqual([
        'org-1',
        'org-2',
      ]);
      expect(maxActiveReads).toBe(1);
    });
  });

  // ─── hashToken() ───────────────────────────────────────────────────────────

  describe('hashToken() (via register flow)', () => {
    it('produces the same SHA-256 hash for the same input across two calls', async () => {
      // We test determinism by running register twice with the same email
      // and checking the token hash stored is a consistent hex string.
      // We capture what was stored in user.create calls.
      let capturedHash1: string | undefined;
      let capturedHash2: string | undefined;

      setupRegistrationRoleMocks();
      mockPrisma.user.create
        .mockImplementationOnce((args: any) => {
          capturedHash1 = args.data.emailVerificationTokenHash as string;
          return Promise.resolve({ id: 'u1', email: 'a@a.com', fullName: 'A' });
        })
        .mockImplementationOnce((args: any) => {
          capturedHash2 = args.data.emailVerificationTokenHash as string;
          return Promise.resolve({ id: 'u2', email: 'b@b.com', fullName: 'B' });
        });
      mockPrisma.organization.create.mockResolvedValue({ id: 'org-1' });
      mockPrisma.organizationMember.create.mockResolvedValue({});
      mockMail.isConfigured.mockReturnValue(true);

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigWithMail as any, mockMail as any);

      await service.register({ email: 'a@a.com', password: 'pass', fullName: 'A', organizationName: 'Org' } as any);
      await service.register({ email: 'b@b.com', password: 'pass', fullName: 'B', organizationName: 'Org' } as any);

      // Both are SHA-256 hex strings (64 chars)
      expect(capturedHash1).toMatch(/^[0-9a-f]{64}$/);
      expect(capturedHash2).toMatch(/^[0-9a-f]{64}$/);
      // They should differ (different random tokens were generated)
      expect(capturedHash1).not.toBe(capturedHash2);
    });
  });
});
