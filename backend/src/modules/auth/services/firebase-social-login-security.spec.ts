jest.mock('firebase-admin/app', () => ({
  getApps: jest.fn(() => [{}]),
  initializeApp: jest.fn(),
}));
jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));
jest.mock('@nestjs/config', () => ({ ConfigService: class { get = jest.fn(); } }));
jest.mock('@nestjs/jwt', () => ({ JwtService: class { signAsync = jest.fn(); } }));
jest.mock('@nestjs/common', () => ({
  Injectable: () => (target: any) => target,
  Logger: class {
    warn = jest.fn();
    error = jest.fn();
    log = jest.fn();
  },
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  UnauthorizedException: class UnauthorizedException extends Error {},
}));

import { getAuth } from 'firebase-admin/auth';
import { UnauthorizedException } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { AuthService } from './auth.service';

describe('Firebase social login token verification', () => {
  const mockVerifyIdToken = jest.fn();
  const mockPrisma: any = {
    user: { findUnique: jest.fn() },
    session: { create: jest.fn().mockResolvedValue({ id: 'session-1' }) },
    organizationMember: {
      findMany: jest.fn().mockResolvedValue([{ organizationId: 'org-1' }]),
    },
    withUser: jest.fn((_userId: string, callback: (tx: any) => any) => callback(mockPrisma)),
    withOrganization: jest.fn(
      (_organizationId: string, _userId: string | undefined, callback: (tx: any) => any) =>
        callback(mockPrisma),
    ),
  };
  const mockJwt = { signAsync: jest.fn().mockResolvedValue('signed-access-token') };
  const mockConfig = {
    firebaseProjectId: 'invoice-studio-test',
    accessTokenTtlSeconds: 900,
    refreshTokenTtlDays: 7,
  };
  const mockMail = { isConfigured: jest.fn().mockReturnValue(false) };
  const request = { ip: '127.0.0.1', userAgent: 'jest' };

  let service: AuthService;

  function unsignedToken(payload: Record<string, unknown>): string {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${header}.${body}.forged-signature`;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    (getAuth as jest.Mock).mockReturnValue({ verifyIdToken: mockVerifyIdToken });
    service = new AuthService(mockPrisma as any, mockJwt as any, mockConfig as any, mockMail as any);
  });

  it.each([
    ['malformed', 'not-a-jwt'],
    [
      'forged claims',
      unsignedToken({
        aud: 'invoice-studio-test',
        iss: 'https://accounts.google.com',
        sub: 'attacker',
        email: 'victim@example.com',
      }),
    ],
    [
      'expired claims',
      unsignedToken({
        aud: 'invoice-studio-test',
        iss: 'https://securetoken.google.com/invoice-studio-test',
        sub: 'attacker',
        email: 'victim@example.com',
        exp: 1,
      }),
    ],
  ])('rejects %s tokens when Firebase verification fails', async (_label, idToken) => {
    mockVerifyIdToken.mockRejectedValue(new Error('Firebase verification failed'));

    await expect(service.socialLogin({ idToken } as any, request)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('accepts verified Firebase claims and creates a session', async () => {
    mockVerifyIdToken.mockResolvedValue({
      email: 'user@example.com',
      email_verified: true,
      name: 'Verified User',
      firebase: { sign_in_provider: 'google.com' },
    });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
      fullName: 'Verified User',
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      memberships: [{ organizationId: 'org-1' }],
    });

    const result = await service.socialLogin({ idToken: 'valid-firebase-id-token' } as any, request);

    expect(mockVerifyIdToken).toHaveBeenCalledWith('valid-firebase-id-token', true);
    expect(result.accessToken).toBe('signed-access-token');
    expect(mockPrisma.session.create).toHaveBeenCalled();
  });
});
