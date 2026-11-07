import { UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { AppConfig } from '../../../config/configuration';
import { PrismaService } from '../../../database/prisma.service';
import { AuthMailService } from './auth-mail.service';
import { AuthService } from './auth.service';

jest.mock('argon2', () => ({
  hash: jest.fn(),
  verify: jest.fn(),
}));
jest.mock('@nestjs/common', () => {
  class MockHttpException extends Error {}
  return {
    Injectable: () => (target: Function) => target,
    Logger: class MockLogger {
      warn() {}
      error() {}
    },
    BadRequestException: MockHttpException,
    ConflictException: MockHttpException,
    UnauthorizedException: MockHttpException,
  };
});
jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));
jest.mock('../../../config/configuration', () => ({ AppConfig: class AppConfig {} }));
jest.mock('../../../database/prisma.service', () => ({ PrismaService: class PrismaService {} }));
jest.mock('./auth-mail.service', () => ({ AuthMailService: class AuthMailService {} }));
jest.mock('firebase-admin/app', () => ({ getApps: jest.fn(), initializeApp: jest.fn() }));
jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));

const verify = argon2.verify as jest.MockedFunction<typeof argon2.verify>;

describe('AuthService.login with optional local password hashes', () => {
  const loginDto = { email: 'user@example.com', password: 'CorrectHorseBattery1!' };
  const requestMetadata = { ip: '127.0.0.1', userAgent: 'auth-test' };

  function setup(passwordHash: string | null) {
    const user = {
      id: 'user-id',
      email: loginDto.email,
      fullName: 'Test User',
      passwordHash,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      memberships: [{ organizationId: 'organization-id' }],
    };
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(user),
        update: jest.fn(),
      },
      session: {
        create: jest.fn().mockResolvedValue({ id: 'session-id' }),
      },
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('signed-access-token') };
    const config = { accessTokenTtlSeconds: 900, refreshTokenTtlDays: 30 };
    const mail = { isConfigured: jest.fn().mockReturnValue(true) };
    const service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as never,
      config as unknown as AppConfig,
      mail as unknown as AuthMailService,
    );

    return { service, prisma, jwt, user };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    verify.mockResolvedValue(true);
  });

  it('continues to verify and create a session for users with a local hash', async () => {
    const { service, prisma, jwt, user } = setup('$argon2id$existing-hash');

    const result = await service.login(loginDto, requestMetadata);

    expect(verify).toHaveBeenCalledWith('$argon2id$existing-hash', loginDto.password);
    expect(prisma.session.create).toHaveBeenCalledTimes(1);
    expect(jwt.signAsync).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      accessToken: 'signed-access-token',
      user: { id: user.id, email: user.email, fullName: user.fullName },
    });
  });

  it('rejects a null-hash account with the generic invalid-credentials response', async () => {
    const { service, prisma } = setup(null);

    await expect(service.login(loginDto, requestMetadata)).rejects.toThrow(
      'Invalid email or password',
    );
    expect(prisma.session.create).not.toHaveBeenCalled();
  });

  it('never calls Argon2 with a null password hash', async () => {
    const { service } = setup(null);

    await expect(service.login(loginDto, requestMetadata)).rejects.toThrow(
      'Invalid email or password',
    );
    expect(verify).not.toHaveBeenCalled();
  });

  it('keeps the existing generic response when Argon2 rejects a password', async () => {
    verify.mockResolvedValue(false);
    const { service, prisma } = setup('$argon2id$existing-hash');

    await expect(service.login(loginDto, requestMetadata)).rejects.toThrow(
      'Invalid email or password',
    );
    expect(verify).toHaveBeenCalledWith('$argon2id$existing-hash', loginDto.password);
    expect(prisma.session.create).not.toHaveBeenCalled();
  });
});
