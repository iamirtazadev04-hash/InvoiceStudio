import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, RoleCode, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { AppConfig } from '../../../config/configuration';
import { DEFAULT_ROLE_PERMISSIONS } from '../../../common/constants/roles.constants';
import { PrismaService } from '../../../database/prisma.service';
import { LoginDto } from '../dto/login.dto';
import { RegisterDto } from '../dto/register.dto';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { EmailDto } from '../dto/email.dto';
import { VerificationTokenDto } from '../dto/verification-token.dto';
import { FirebaseSocialLoginDto } from '../dto/firebase-social-login.dto';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { AuthMailService } from './auth-mail.service';
import { formatLogEvent } from '../../../common/logging/log-redaction';

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const ALLOWED_SOCIAL_PROVIDERS = new Set(['google.com', 'github.com']);
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;
const DEFAULT_SESSION_ABSOLUTE_TTL_DAYS = 30;
const REFRESH_CONCURRENCY_GRACE_MS = 15_000;
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,p=1,t=2$mitqWIQVnA+g+80fFLoySg$QHcvBx4mWGPUOUtn22tI7VEqU8Bo6MNizcSe3jvmUS8';

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  sessionExpiresAt?: Date;
  user: { id: string; email: string; fullName: string };
}

interface SessionContext {
  sessionId: string;
  userId: string;
  organizationId: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    private readonly mail: AuthMailService,
  ) {}

  async register(dto: RegisterDto): Promise<{ message: string; emailSent: boolean }> {
    const email = dto.email.trim().toLowerCase();
    const verificationToken = randomBytes(32).toString('base64url');
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const userId = randomUUID();
    const organizationId = randomUUID();
    const slugBase =
      dto.organizationName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 130) || 'workspace';
    const slug = `${slugBase}-${randomBytes(4).toString('hex')}`;

    let created: {
      user: { id: string; email: string; fullName: string };
      organization: { id: string };
    };
    try {
      created = await this.prisma.withOrganization(
        organizationId,
        userId,
        async (transaction) => {
          const roleIds = await this.ensureBaselineRolesAndPermissions(transaction);

          const user = await transaction.user.create({
            data: {
              id: userId,
              email,
              fullName: dto.fullName.trim(),
              passwordHash,
              emailVerificationTokenHash: this.hashToken(verificationToken),
              emailVerificationExpiresAt: new Date(
                Date.now() + EMAIL_VERIFICATION_TTL_MS,
              ),
            },
            select: { id: true, email: true, fullName: true },
          });
          const organization = await transaction.organization.create({
            data: { id: organizationId, name: dto.organizationName.trim(), slug },
            select: { id: true },
          });
          await transaction.organizationMember.create({
            data: {
              userId: user.id,
              organizationId: organization.id,
              roleId: roleIds.get(RoleCode.OWNER)!,
            },
          });
          return { user, organization };
        },
      );

    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }

    if (!this.mail.isConfigured()) {
      return {
        message:
          'Account created, but email delivery is not configured. An administrator must configure SMTP before you can verify your email and log in.',
        emailSent: false,
      };
    }

    let emailSent = false;
    try {
      await this.mail.sendVerificationEmail(
        created.user.email,
        created.user.fullName,
        verificationToken,
      );
      emailSent = true;
    } catch (mailError) {
      this.logger.warn(formatLogEvent({
        event: 'verification_email_delivery_failed',
        errorName: mailError instanceof Error ? mailError.name : 'UnknownError',
        errorCode: (mailError as any)?.code,
        responseCode: (mailError as any)?.responseCode,
      }));
      return {
        message:
          'Account created, but the verification email could not be sent. Please contact support or request a new link.',
        emailSent: false,
      };
    }
    return {
      message: 'Account created. Check your email for a verification link.',
      emailSent,
    };
  }

  async verifyEmail(dto: VerificationTokenDto): Promise<{ message: string }> {
    const tokenHash = this.hashToken(dto.token);
    const now = new Date();
    const user = await this.prisma.user.findFirst({
      where: {
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: { gt: now },
      },
      select: { id: true, emailVerifiedAt: true },
    });
    if (!user) {
      throw new BadRequestException('This verification link is invalid or expired.');
    }
    if (user.emailVerifiedAt) {
      await this.prisma.user.updateMany({
        where: { id: user.id, emailVerificationTokenHash: tokenHash },
        data: {
          emailVerificationTokenHash: null,
          emailVerificationExpiresAt: null,
        },
      });
      throw new BadRequestException('This verification link is invalid or expired.');
    }

    const result = await this.prisma.user.updateMany({
      where: {
        id: user.id,
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: { gt: now },
        emailVerifiedAt: null,
      },
      data: {
        emailVerifiedAt: now,
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
      },
    });
    if (result.count !== 1) {
      throw new BadRequestException(
        'This verification link is invalid or expired.',
      );
    }
    return { message: 'Email verified. You can now log in.' };
  }

  async resendVerificationEmail(dto: EmailDto): Promise<{ message: string }> {
    if (!this.mail.isConfigured()) {
      throw new ServiceUnavailableException('Email delivery is not configured.');
    }
    const response = {
      message:
        'If that account needs verification, a new link will be sent shortly.',
    };
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: { id: true, email: true, fullName: true, emailVerifiedAt: true },
    });
    if (!user || user.emailVerifiedAt) {
      return response;
    }

    const token = randomBytes(32).toString('base64url');
    const updated = await this.prisma.user.updateMany({
      where: { id: user.id, emailVerifiedAt: null },
      data: {
        emailVerificationTokenHash: this.hashToken(token),
        emailVerificationExpiresAt: new Date(
          Date.now() + EMAIL_VERIFICATION_TTL_MS,
        ),
      },
    });
    if (updated.count === 1) {
      void this.mail
        .sendVerificationEmail(user.email, user.fullName, token)
        .catch((mailError: unknown) => {
          this.logger.warn(
            formatLogEvent({
              event: 'verification_email_delivery_failed',
              errorName:
                mailError instanceof Error ? mailError.name : 'UnknownError',
            }),
          );
        });
    }
    return response;
  }

  async requestPasswordReset(dto: EmailDto): Promise<{ message: string }> {
    if (!this.mail.isConfigured()) {
      return {
        message: 'Email service is not configured. Please contact support.',
      };
    }
    const message = {
      message:
        'If an account exists for that email, a password reset link will be sent shortly.',
    };
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: { id: true, email: true, fullName: true, emailVerifiedAt: true },
    });
    if (!user || !user.emailVerifiedAt) return message;

    const token = randomBytes(32).toString('base64url');
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetTokenHash: this.hashToken(token),
        passwordResetExpiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });
    void this.mail
      .sendPasswordResetEmail(user.email, user.fullName, token)
      .catch((mailError: unknown) => {
        this.logger.warn(
          formatLogEvent({
            event: 'password_reset_email_delivery_failed',
            errorName:
              mailError instanceof Error ? mailError.name : 'UnknownError',
          }),
        );
      });
    return message;
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const tokenHash = this.hashToken(dto.token);
    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { gt: new Date() },
      },
      select: { id: true, email: true, fullName: true },
    });
    if (!user) {
      throw new BadRequestException('This password reset link is invalid or expired.');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    await this.prisma.$transaction(async (transaction) => {
      const updated = await transaction.user.updateMany({
        where: {
          id: user.id,
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: { gt: new Date() },
        },
        data: {
          passwordHash,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      if (updated.count !== 1) {
        throw new BadRequestException(
          'This password reset link is invalid or expired.',
        );
      }
      await transaction.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    this.notifyPasswordChanged(user.email, user.fullName);
    return { message: 'Password updated. You can now log in with your new password.' };
  }

  async changePassword(
    userId: string,
    sessionId: string,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        status: true,
      },
    });
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account is no longer active');
    }
    const matches = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'New password must be different from your current password',
      );
    }

    const passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    await this.prisma.$transaction(async (transaction) => {
      await transaction.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });
      await transaction.session.updateMany({
        where: {
          userId: user.id,
          id: { not: sessionId },
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    });
    this.notifyPasswordChanged(user.email, user.fullName);
    return { message: 'Password updated successfully. Other active sessions have been signed out.' };
  }

  async login(dto: LoginDto, request: { ip?: string; userAgent?: string }): Promise<AuthResult> {
    const now = new Date();
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        status: true,
        emailVerifiedAt: true,
        failedLoginAttempts: true,
        lockedUntil: true,
      },
    });
    const passwordMatches = await argon2.verify(
      user?.passwordHash || DUMMY_PASSWORD_HASH,
      dto.password,
    );

    if (user?.lockedUntil && user.lockedUntil > now) {
      throw new UnauthorizedException(
        'Account is temporarily locked due to too many failed login attempts. Please try again later.',
      );
    }

    if (!user || !user.passwordHash || user.status !== UserStatus.ACTIVE || !passwordMatches) {
      if (user && user.status === UserStatus.ACTIVE && !passwordMatches) {
        const baseAttempts =
          user.lockedUntil && user.lockedUntil <= now ? 0 : (user.failedLoginAttempts ?? 0);
        const nextAttempts = baseAttempts + 1;
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: nextAttempts,
            lockedUntil:
              nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS
                ? new Date(now.getTime() + ACCOUNT_LOCKOUT_MS)
                : null,
          },
        });
      }
      throw new UnauthorizedException('Invalid email or password');
    }

    const memberships = await this.prisma.withUser(user.id, (transaction) =>
      transaction.organizationMember.findMany({
        where: { userId: user.id },
        orderBy: { joinedAt: 'asc' },
        select: { organizationId: true },
      }),
    );
    if (!memberships.length) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException('Please verify your email before logging in.');
    }

    const membership = dto.organizationId
      ? memberships.find((item) => item.organizationId === dto.organizationId)
      : memberships[0];
    if (!membership) throw new UnauthorizedException('Invalid email or password');

    if ((user.failedLoginAttempts ?? 0) > 0 || user.lockedUntil) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }
    return this.createSession(user, membership.organizationId, request);
  }

  async socialLogin(
    dto: FirebaseSocialLoginDto,
    request: { ip?: string; userAgent?: string },
  ): Promise<AuthResult> {
    const firebaseProjectId = this.config.firebaseProjectId;
    const firebaseAppName = `invoice-social-auth-${firebaseProjectId}`;
    const app =
      getApps().find((candidate) => candidate.name === firebaseAppName) ??
      initializeApp({ projectId: firebaseProjectId }, firebaseAppName);

    let decoded:
      | {
          email?: string;
          email_verified?: boolean;
          name?: string;
          firebase?: {
            sign_in_provider?: string;
            identities?: { email?: string[] };
          };
        }
      | undefined;
    try {
      // Signature, audience and expiry are checked with Google's public keys.
      // The revocation check (second argument) needs a service account, which
      // the server does not have, and the token is only used once to sign in.
      decoded = await getAuth(app).verifyIdToken(dto.idToken);
    } catch (tokenError: any) {
      this.logger.warn(formatLogEvent({
        event: 'firebase_token_verification_failed',
        errorCode: tokenError?.code,
        errorName: tokenError instanceof Error ? tokenError.name : 'UnknownError',
      }));
      throw new UnauthorizedException('Invalid or expired social authentication token');
    }

    if (decoded.email_verified !== true) {
      throw new UnauthorizedException(
        'Social account email is not verified. Verify it with the provider and try again.',
      );
    }

    const signInProvider = decoded.firebase?.sign_in_provider;
    if (!signInProvider || !ALLOWED_SOCIAL_PROVIDERS.has(signInProvider)) {
      throw new UnauthorizedException('Unsupported social authentication provider');
    }

    const resolvedEmail = decoded.email;

    if (!resolvedEmail) {
      throw new BadRequestException('Social account has no email address associated');
    }

    const email = resolvedEmail.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        emailVerifiedAt: true,
      },
    });
    type SocialUser = NonNullable<typeof existingUser> & {
      memberships: { organizationId: string }[];
    };
    let user: SocialUser | null = existingUser
      ? {
          ...existingUser,
          memberships: await this.prisma.withUser(existingUser.id, (transaction) =>
            transaction.organizationMember.findMany({
              where: { userId: existingUser.id },
              orderBy: { joinedAt: 'asc' },
              select: { organizationId: true },
            }),
          ),
        }
      : null;

    if (!user) {
      const name = (decoded.name || email.split('@')[0] || 'User').trim();
      const slugBase =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 130) || 'workspace';
      const slug = `${slugBase}-${randomBytes(4).toString('hex')}`;
      const randomPassword = randomBytes(32).toString('hex');
      const passwordHash = await argon2.hash(randomPassword, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      });
      const newUserId = randomUUID();
      const newOrganizationId = randomUUID();

      user = await this.prisma.withOrganization(
        newOrganizationId,
        newUserId,
        async (transaction) => {
          const roleIds = await this.ensureBaselineRolesAndPermissions(transaction);

          const newUser = await transaction.user.create({
            data: {
              id: newUserId,
              email,
              fullName: name,
              passwordHash,
              emailVerifiedAt: new Date(),
            },
            select: {
              id: true,
              email: true,
              fullName: true,
              status: true,
              emailVerifiedAt: true,
            },
          });

          const organization = await transaction.organization.create({
            data: { id: newOrganizationId, name: `${name}'s Workspace`, slug },
            select: { id: true },
          });

          await transaction.organizationMember.create({
            data: {
              userId: newUser.id,
              organizationId: organization.id,
              roleId: roleIds.get(RoleCode.OWNER)!,
            },
          });

          return {
            ...newUser,
            memberships: [{ organizationId: organization.id }],
          };
        },
      );
    } else {
      if (user.status !== UserStatus.ACTIVE) {
        throw new UnauthorizedException('Your account is inactive or suspended');
      }

      if (!user.emailVerifiedAt) {
        const verifiedAt = new Date();
        const replacementHash = await argon2.hash(randomBytes(32).toString('hex'), {
          type: argon2.argon2id,
          memoryCost: 19456,
          timeCost: 2,
          parallelism: 1,
        });
        await this.prisma.$transaction(async (transaction) => {
          await transaction.user.update({
            where: { id: user!.id },
            data: {
              emailVerifiedAt: verifiedAt,
              emailVerificationTokenHash: null,
              emailVerificationExpiresAt: null,
              passwordHash: replacementHash,
            },
          });
          await transaction.session.updateMany({
            where: { userId: user!.id, revokedAt: null },
            data: { revokedAt: verifiedAt },
          });
        });
        user.emailVerifiedAt = verifiedAt;
      }

      if (!user.memberships.length) {
        const slugBase =
          user.fullName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 130) || 'workspace';
        const slug = `${slugBase}-${randomBytes(4).toString('hex')}`;
        const organizationId = randomUUID();

        await this.prisma.withOrganization(
          organizationId,
          user.id,
          async (transaction) => {
            const roleIds = await this.ensureBaselineRolesAndPermissions(transaction);
            const ownerRoleId = roleIds.get(RoleCode.OWNER);
            if (!ownerRoleId) {
              throw new ServiceUnavailableException('Workspace roles are not configured');
            }
            await transaction.organization.create({
              data: { id: organizationId, name: `${user!.fullName}'s Workspace`, slug },
            });
            await transaction.organizationMember.create({
              data: {
                userId: user!.id,
                organizationId,
                roleId: ownerRoleId,
              },
            });
          },
        );
        user.memberships = [{ organizationId }];
      }
    }

    const membership = user.memberships[0];
    if (!membership) {
      throw new UnauthorizedException('Workspace membership could not be resolved');
    }
    return this.createSession(user, membership.organizationId, request);
  }

  async refresh(
    refreshToken: string | undefined,
    request: { ip?: string; userAgent?: string },
  ): Promise<AuthResult> {
    if (!refreshToken) throw new UnauthorizedException('Refresh token is required');

    const now = new Date();
    const oldHash = this.hashToken(refreshToken);
    const session = await this.prisma.session.findUnique({
      where: { refreshHash: oldHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            status: true,
            emailVerifiedAt: true,
          },
        },
      },
    });
    if (!session) {
      const reusedToken = await this.prisma.refreshToken?.findUnique?.({
        where: { tokenHash: oldHash },
        select: { sessionId: true, usedAt: true },
      });
      if (reusedToken) {
        const activeSession = await this.prisma.session.findFirst({
          where: {
            id: reusedToken.sessionId,
            revokedAt: null,
            expiresAt: { gt: now },
            absoluteExpiresAt: { gt: now },
          },
          select: { id: true },
        });
        if (
          activeSession &&
          reusedToken.usedAt instanceof Date &&
          now.getTime() - reusedToken.usedAt.getTime() <= REFRESH_CONCURRENCY_GRACE_MS
        ) {
          throw new ConflictException('A concurrent session refresh completed. Retry with the updated session cookie.');
        }
        await this.prisma.session.updateMany({
          where: { id: reusedToken.sessionId, revokedAt: null },
          data: { revokedAt: now },
        });
        this.logger.warn(
          formatLogEvent({
            event: 'refresh_token_reuse_detected',
            sessionId: reusedToken.sessionId,
          }),
        );
        throw new UnauthorizedException('Refresh token has already been used');
      }
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }

    if (
      session.revokedAt ||
      session.expiresAt <= now ||
      (session.absoluteExpiresAt && session.absoluteExpiresAt <= now) ||
      session.user.status !== UserStatus.ACTIVE ||
      !session.user.emailVerifiedAt ||
      !session.organizationId
    ) {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }

    const membership = await this.prisma.withOrganization(
      session.organizationId,
      session.userId,
      (transaction) =>
        transaction.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId: session.organizationId!,
              userId: session.userId,
            },
          },
          select: { id: true },
        }),
    );
    if (!membership) throw new UnauthorizedException('Workspace access has been revoked');

    const refreshTokenNew = randomBytes(48).toString('base64url');
    const refreshHash = this.hashToken(refreshTokenNew);
    const absoluteExpiresAt = session.absoluteExpiresAt ?? this.absoluteExpiry(now);
    const expiresAt = this.clampedRefreshExpiry(absoluteExpiresAt, now);

    const rotated = await this.prisma.$transaction(async (transaction) => {
      const rotation = await transaction.session.updateMany({
        where: {
          id: session.id,
          refreshHash: oldHash,
          revokedAt: null,
          expiresAt: { gt: now },
          ...(session.absoluteExpiresAt ? { absoluteExpiresAt: { gt: now } } : {}),
        },
        data: { refreshHash, expiresAt, userAgent: request.userAgent, ipAddress: request.ip },
      });
      if (rotation.count !== 1) {
        return false;
      }
      await transaction.refreshToken?.createMany?.({
        data: [{ sessionId: session.id, tokenHash: oldHash }],
        skipDuplicates: true,
      });
      return true;
    });
    if (!rotated) {
      const activeSession = await this.prisma.session.findFirst({
        where: {
          id: session.id,
          refreshHash: { not: oldHash },
          revokedAt: null,
          expiresAt: { gt: now },
          absoluteExpiresAt: { gt: now },
        },
        select: { id: true },
      });
      if (activeSession) {
        throw new ConflictException('A concurrent session refresh completed. Retry with the updated session cookie.');
      }
      throw new UnauthorizedException('Refresh token has already been used');
    }

    return {
      accessToken: await this.signAccessToken({
        sessionId: session.id,
        userId: session.userId,
        organizationId: session.organizationId,
      }),
      refreshToken: refreshTokenNew,
      expiresIn: this.config.accessTokenTtlSeconds,
      sessionExpiresAt: expiresAt,
      user: {
        id: session.user.id,
        email: session.user.email,
        fullName: session.user.fullName,
      },
    };
  }

  async switchOrganization(
    user: { userId: string; sessionId: string; organizationId: string },
    organizationId: string,
  ) {
    return this.prisma.withOrganization(
      organizationId,
      user.userId,
      async (transaction) => {
        const membership = await transaction.organizationMember.findUnique({
          where: {
            organizationId_userId: { organizationId, userId: user.userId },
          },
          select: { id: true },
        });
        if (!membership) throw new UnauthorizedException('Workspace access is not available');

        const updated = await transaction.session.updateMany({
          where: {
            id: user.sessionId,
            userId: user.userId,
            organizationId: user.organizationId,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { organizationId },
        });
        if (updated.count !== 1) {
          throw new UnauthorizedException('The current session is no longer active');
        }

        return {
          accessToken: await this.signAccessToken({
            sessionId: user.sessionId,
            userId: user.userId,
            organizationId,
          }),
          expiresIn: this.config.accessTokenTtlSeconds,
          organizationId,
        };
      },
    );
  }

  async exportPersonalData(userId: string) {
    return this.prisma.withUser(userId, async (transaction) => {
      const profile = await transaction.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          fullName: true,
          status: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      });
      if (!profile) throw new NotFoundException('Account not found');

      const memberships = await transaction.organizationMember.findMany({
        where: { userId },
        orderBy: { joinedAt: 'asc' },
        select: {
          joinedAt: true,
          role: { select: { code: true, name: true } },
          organization: {
            select: { id: true, name: true, slug: true, defaultCurrency: true },
          },
        },
      });
      const sessions = await transaction.session.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          organizationId: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
          expiresAt: true,
          revokedAt: true,
        },
      });
      const notifications: Array<{
        type: string;
        status: string;
        payload: Prisma.JsonValue | null;
        createdAt: Date;
        readAt: Date | null;
      }> = [];
      for (const membership of memberships) {
        const rows = await this.prisma.withOrganization(
          membership.organization.id,
          userId,
          (tenantTransaction) =>
            tenantTransaction.notification.findMany({
              where: {
                userId,
                organizationId: membership.organization.id,
              },
              orderBy: { createdAt: 'desc' },
              select: {
                type: true,
                status: true,
                payload: true,
                createdAt: true,
                readAt: true,
              },
            }),
        );
        notifications.push(...rows);
      }

      return {
        exportedAt: new Date().toISOString(),
        profile,
        memberships,
        sessions,
        notifications,
      };
    });
  }

  async deleteAccount(userId: string, confirmationEmail: string) {
    const replacementPasswordHash = await argon2.hash(
      randomBytes(64).toString('hex'),
      {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      },
    );

    return this.prisma.withUser(userId, async (transaction) => {
      const account = await transaction.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          status: true,
          memberships: {
            select: {
              organizationId: true,
              role: { select: { code: true } },
            },
          },
        },
      });
      if (
        !account ||
        account.status !== UserStatus.ACTIVE ||
        account.email.toLowerCase() !== confirmationEmail.trim().toLowerCase()
      ) {
        throw new BadRequestException('Enter the account email to confirm deletion');
      }
      if (account.memberships.some(({ role }) => role.code === RoleCode.OWNER)) {
        throw new ConflictException(
          'Transfer ownership of every workspace before deleting this account',
        );
      }

      for (const membership of account.memberships) {
        const ownerCount = await this.prisma.withOrganization(
          membership.organizationId,
          userId,
          (tenantTransaction) =>
            tenantTransaction.organizationMember.count({
              where: {
                organizationId: membership.organizationId,
                role: { code: RoleCode.OWNER },
              },
            }),
        );
        if (ownerCount === 0) {
          throw new ConflictException(
            'Assign a workspace owner before deleting this account',
          );
        }
        await this.prisma.withOrganization(
          membership.organizationId,
          userId,
          (tenantTransaction) =>
            tenantTransaction.notification.deleteMany({
              where: { userId, organizationId: membership.organizationId },
            }),
        );
      }

      await transaction.organizationMember.deleteMany({ where: { userId } });
      await transaction.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await transaction.user.update({
        where: { id: userId },
        data: {
          email: `deleted+${userId}@deleted.invalid`,
          fullName: 'Deleted user',
          passwordHash: replacementPasswordHash,
          status: UserStatus.DISABLED,
          emailVerifiedAt: null,
          emailVerificationTokenHash: null,
          emailVerificationExpiresAt: null,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
      });
      return { deleted: true };
    });
  }

  async logout(sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async logoutFromTokens(
    bearerToken?: string,
    refreshToken?: string,
  ): Promise<void> {
    let sessionId: string | undefined;
    if (bearerToken) {
      try {
        const payload = await this.jwt.verifyAsync<{ sid?: unknown }>(bearerToken, {
          ignoreExpiration: true,
          algorithms: ['HS256'],
        });
        if (typeof payload?.sid === 'string') {
          sessionId = payload.sid;
        }
      } catch {
        // Ignore invalid bearer signature if refresh cookie is provided
      }
    }

    const now = new Date();
    if (sessionId) {
      await this.prisma.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: now },
      });
    }

    if (refreshToken) {
      const refreshHash = this.hashToken(refreshToken);
      const revoked = await this.prisma.session.updateMany({
        where: { refreshHash, revokedAt: null },
        data: { revokedAt: now },
      });
      if (revoked.count === 0) {
        const rotated = await this.prisma.refreshToken?.findUnique?.({
          where: { tokenHash: refreshHash },
          select: { sessionId: true },
        });
        if (rotated) {
          await this.prisma.session.updateMany({
            where: { id: rotated.sessionId, revokedAt: null },
            data: { revokedAt: now },
          });
        }
      }
    }
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async logoutOtherDevices(userId: string, currentSessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, id: { not: currentSessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async listActiveSessions(userId: string, currentSessionId: string) {
    const now = new Date();
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
        absoluteExpiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        organizationId: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
        absoluteExpiresAt: true,
      },
    });
    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, targetSessionId: string): Promise<void> {
    const result = await this.prisma.session.updateMany({
      where: { id: targetSessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException('Active session not found');
    }
  }

  private async createSession(
    user: { id: string; email: string; fullName: string },
    organizationId: string,
    request: { ip?: string; userAgent?: string },
  ): Promise<AuthResult> {
    const now = new Date();
    const refreshToken = randomBytes(48).toString('base64url');
    const absoluteExpiresAt = this.absoluteExpiry(now);
    const expiresAt = this.clampedRefreshExpiry(absoluteExpiresAt, now);
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        organizationId,
        refreshHash: this.hashToken(refreshToken),
        expiresAt,
        absoluteExpiresAt,
        ipAddress: request.ip,
        userAgent: request.userAgent,
      },
      select: { id: true },
    });
    return {
      accessToken: await this.signAccessToken({
        sessionId: session.id,
        userId: user.id,
        organizationId,
      }),
      refreshToken,
      expiresIn: this.config.accessTokenTtlSeconds,
      sessionExpiresAt: expiresAt,
      user,
    };
  }

  private async ensureBaselineRolesAndPermissions(
    transaction: Prisma.TransactionClient,
  ): Promise<Map<RoleCode, string>> {
    const roleNames: Record<RoleCode, string> = {
      OWNER: 'Owner',
      ADMIN: 'Admin',
      MEMBER: 'Member',
      GUEST: 'Guest',
    };
    const roleCodes = Object.values(RoleCode);
    let roles = await transaction.role.findMany({
      where: { code: { in: roleCodes } },
      select: { id: true, code: true },
    });
    const existingRoleCodes = new Set(roles.map((role) => role.code));
    const missingRoleCodes = roleCodes.filter(
      (roleCode) => !existingRoleCodes.has(roleCode),
    );
    if (missingRoleCodes.length > 0) {
      await transaction.role.createMany({
        data: missingRoleCodes.map((code) => ({ code, name: roleNames[code] })),
        skipDuplicates: true,
      });
      roles = await transaction.role.findMany({
        where: { code: { in: roleCodes } },
        select: { id: true, code: true },
      });
    }
    const roleIds = new Map(roles.map((role) => [role.code, role.id]));

    const permissionKeys = [
      ...new Set(Object.values(DEFAULT_ROLE_PERMISSIONS).flat()),
    ];
    let permissions = await transaction.permission.findMany({
      where: { key: { in: permissionKeys } },
      select: { id: true, key: true },
    });
    const existingPermissionKeys = new Set(
      permissions.map((permission) => permission.key),
    );
    const missingPermissionKeys = permissionKeys.filter(
      (key) => !existingPermissionKeys.has(key),
    );
    if (missingPermissionKeys.length > 0) {
      await transaction.permission.createMany({
        data: missingPermissionKeys.map((key) => ({ key })),
        skipDuplicates: true,
      });
      const createdPermissions = await transaction.permission.findMany({
        where: { key: { in: missingPermissionKeys } },
        select: { id: true, key: true },
      });
      permissions = [...permissions, ...createdPermissions];
    }

    const permissionIds = new Map(
      permissions.map((permission) => [permission.key, permission.id]),
    );
    const expectedRolePermissions = roleCodes.flatMap((roleCode) => {
      const roleId = roleIds.get(roleCode);
      if (!roleId) throw new Error(`Missing baseline role: ${roleCode}`);
      return DEFAULT_ROLE_PERMISSIONS[roleCode].map((key) => {
        const permissionId = permissionIds.get(key);
        if (!permissionId) throw new Error(`Missing baseline permission: ${key}`);
        return { roleId, permissionId };
      });
    });
    const existingRolePermissions = await transaction.rolePermission.findMany({
      where: {
        roleId: { in: [...roleIds.values()] },
        permissionId: { in: [...permissionIds.values()] },
      },
      select: { roleId: true, permissionId: true },
    });
    const existingRolePermissionKeys = new Set(
      existingRolePermissions.map(
        ({ roleId, permissionId }) => `${roleId}:${permissionId}`,
      ),
    );
    const missingRolePermissions = expectedRolePermissions.filter(
      ({ roleId, permissionId }) =>
        !existingRolePermissionKeys.has(`${roleId}:${permissionId}`),
    );
    if (missingRolePermissions.length > 0) {
      await transaction.rolePermission.createMany({
        data: missingRolePermissions,
        skipDuplicates: true,
      });
    }

    return roleIds;
  }

  private notifyPasswordChanged(email: string, fullName: string): void {
    if (!this.mail.isConfigured()) return;
    void this.mail
      .sendPasswordChangedEmail(email, fullName)
      .catch((mailError: unknown) => {
        this.logger.warn(
          formatLogEvent({
            event: 'password_changed_email_delivery_failed',
            errorName:
              mailError instanceof Error ? mailError.name : 'UnknownError',
          }),
        );
      });
  }

  private async signAccessToken(context: SessionContext): Promise<string> {
    return this.jwt.signAsync({
      sub: context.userId,
      sid: context.sessionId,
      org: context.organizationId,
    });
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private absoluteExpiry(from = new Date()): Date {
    const days = this.config.sessionAbsoluteTtlDays ?? DEFAULT_SESSION_ABSOLUTE_TTL_DAYS;
    return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
  }

  private clampedRefreshExpiry(absoluteExpiresAt: Date, from = new Date()): Date {
    const slidingMs = this.config.refreshTokenTtlDays * 24 * 60 * 60 * 1000;
    const targetMs = Math.min(from.getTime() + slidingMs, absoluteExpiresAt.getTime());
    return new Date(targetMs);
  }
}
