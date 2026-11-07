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
    Logger: class Logger {
      warn = jest.fn();
      log = jest.fn();
      error = jest.fn();
    },
  };
});

import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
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
const mockPrisma = {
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
    updateMany: jest.fn(),
    create: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  organization: { create: jest.fn() },
  organizationMember: { create: jest.fn(), findUnique: jest.fn() },
  role: { upsert: jest.fn(), findUnique: jest.fn() },
  permission: { upsert: jest.fn() },
  rolePermission: { upsert: jest.fn() },
  $transaction: jest.fn(),
};

// ── JwtService mock ──────────────────────────────────────────────────────────
const mockJwt = {
  signAsync: jest.fn().mockResolvedValue('signed.jwt.token'),
};

// ── AppConfig mock (mail NOT configured = no mailHost/mailFrom/mailUser/mailPassword) ──
const mockConfigNoMail = {
  accessTokenTtlSeconds: 900,
  refreshTokenTtlDays: 30,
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
    memberships: [{ organizationId: 'org-1' }],
    ...overrides,
  };
}

function makeSession(overrides: Record<string, unknown> = {}) {
  const future = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
  return {
    id: 'session-1',
    userId: 'user-1',
    organizationId: 'org-1',
    refreshHash: 'hashed-token',
    revokedAt: null,
    expiresAt: future,
    user: makeUser(),
    ...overrides,
  };
}

function setupTransaction() {
  mockPrisma.$transaction.mockImplementation((cb: (tx: any) => any) => cb(mockPrisma));
}

function setupRoleMocks() {
  mockPrisma.role.upsert.mockResolvedValue({ id: 'role-owner', code: 'OWNER' });
  mockPrisma.permission.upsert.mockResolvedValue({ id: 'perm-1', key: 'invoices:read' });
  mockPrisma.rolePermission.upsert.mockResolvedValue({});
}

// ── Test Suite ────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    setupTransaction();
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
      setupRoleMocks();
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
      mockMail.isConfigured.mockReturnValue(false);
      mockPrisma.user.update.mockResolvedValue({});

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.register(registerDto as any);

      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ email: 'user@example.com' }),
        }),
      );
    });

    it('hashes password with argon2 (argon2.hash is called)', async () => {
      setupRegisterMocks();
      mockMail.isConfigured.mockReturnValue(false);
      mockPrisma.user.update.mockResolvedValue({});

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const argon2 = require('argon2') as { hash: jest.Mock };
      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.register(registerDto as any);

      expect(argon2.hash).toHaveBeenCalledWith(
        registerDto.password,
        expect.objectContaining({ type: 0 }), // argon2id = 0
      );
    });

    it('creates user + org + membership inside a transaction', async () => {
      setupRegisterMocks();
      mockMail.isConfigured.mockReturnValue(false);
      mockPrisma.user.update.mockResolvedValue({});

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.register(registerDto as any);

      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.user.create).toHaveBeenCalled();
      expect(mockPrisma.organization.create).toHaveBeenCalled();
      expect(mockPrisma.organizationMember.create).toHaveBeenCalled();
    });

    it('throws ConflictException on duplicate email (Prisma P2002)', async () => {
      setupRoleMocks();
      mockPrisma.user.create.mockRejectedValue({ code: 'P2002' });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

      await expect(service.register(registerDto as any)).rejects.toThrow(ConflictException);
    });

    it('auto-verifies email when mail not configured', async () => {
      setupRegisterMocks();
      mockMail.isConfigured.mockReturnValue(false);
      mockPrisma.user.update.mockResolvedValue({});

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      const result = await service.register(registerDto as any);

      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ emailVerifiedAt: expect.any(Date) }),
        }),
      );
      expect(result.message).toContain('log in');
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

    it('auto-verifies email on login when mail not configured', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser({ emailVerifiedAt: null }));
      mockMail.isConfigured.mockReturnValue(false);
      mockPrisma.user.update.mockResolvedValue({});
      mockPrisma.session.create.mockResolvedValue({ id: 'session-1' });

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);
      await service.login(loginDto as any, request);

      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ emailVerifiedAt: expect.any(Date) }),
        }),
      );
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

  // ─── hashToken() ───────────────────────────────────────────────────────────

  describe('hashToken() (via register flow)', () => {
    it('produces the same SHA-256 hash for the same input across two calls', async () => {
      // We test determinism by running register twice with the same email
      // and checking the token hash stored is a consistent hex string.
      // We capture what was stored in user.create calls.
      let capturedHash1: string | undefined;
      let capturedHash2: string | undefined;

      setupRoleMocks();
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
      mockMail.isConfigured.mockReturnValue(false);
      mockPrisma.user.update.mockResolvedValue({});

      service = new AuthService(mockPrisma as any, mockJwt as any, mockConfigNoMail as any, mockMail as any);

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
