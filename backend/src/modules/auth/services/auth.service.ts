import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RoleCode, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { AppConfig } from '../../../config/configuration';
import { DEFAULT_ROLE_PERMISSIONS } from '../../../common/constants/roles.constants';
import { PrismaService } from '../../../database/prisma.service';
import { LoginDto } from '../dto/login.dto';
import { RegisterDto } from '../dto/register.dto';
import { ResetPasswordDto } from '../dto/reset-password.dto';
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

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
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

  async register(dto: RegisterDto): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const verificationToken = randomBytes(32).toString('base64url');
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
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
      created = await this.prisma.$transaction(async (transaction) => {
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

        const user = await transaction.user.create({
          data: {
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
          data: { name: dto.organizationName.trim(), slug },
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
      });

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
      };
    }

    try {
      await this.mail.sendVerificationEmail(
        created.user.email,
        created.user.fullName,
        verificationToken,
      );
    } catch (mailError) {
      this.logger.warn(formatLogEvent({
        event: 'verification_email_delivery_failed',
        errorName: mailError instanceof Error ? mailError.name : 'UnknownError',
      }));
    }
    return {
      message: 'Account created. Check your email for a verification link.',
    };
  }

  async verifyEmail(dto: VerificationTokenDto): Promise<{ message: string }> {
    const tokenHash = this.hashToken(dto.token);
    const user = await this.prisma.user.findFirst({
      where: {
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: { gt: new Date() },
      },
      select: { id: true, emailVerifiedAt: true },
    });
    if (!user) {
      throw new BadRequestException('This verification link is invalid or expired.');
    }
    if (!user.emailVerifiedAt) {
      const result = await this.prisma.user.updateMany({
        where: {
          id: user.id,
          emailVerificationTokenHash: tokenHash,
          emailVerificationExpiresAt: { gt: new Date() },
          emailVerifiedAt: null,
        },
        data: { emailVerifiedAt: new Date() },
      });
      if (result.count !== 1) {
        const latest = await this.prisma.user.findFirst({
          where: { id: user.id, emailVerifiedAt: { not: null } },
          select: { id: true },
        });
        if (!latest) {
          throw new BadRequestException(
            'This verification link is invalid or expired.',
          );
        }
      }
    }
    return { message: 'Email verified. You can now log in.' };
  }

  async resendVerificationEmail(dto: EmailDto): Promise<{ message: string }> {
    if (!this.mail.isConfigured()) {
      throw new ServiceUnavailableException('Email delivery is not configured.');
    }
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: { id: true, email: true, fullName: true, emailVerifiedAt: true },
    });
    if (!user || user.emailVerifiedAt) {
      return {
        message:
          'If that account needs verification, a new link will be sent shortly.',
      };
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
      await this.mail.sendVerificationEmail(user.email, user.fullName, token);
    }
    return {
      message: 'If that account needs verification, a new link will be sent shortly.',
    };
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
    await this.mail.sendPasswordResetEmail(user.email, user.fullName, token);
    return message;
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const tokenHash = this.hashToken(dto.token);
    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { gt: new Date() },
      },
      select: { id: true },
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
    return { message: 'Password updated. You can now log in with your new password.' };
  }

  async login(dto: LoginDto, request: { ip?: string; userAgent?: string }): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        status: true,
        emailVerifiedAt: true,
        memberships: {
          orderBy: { joinedAt: 'asc' },
          select: { organizationId: true },
        },
      },
    });

    if (
      !user ||
      !user.passwordHash ||
      user.status !== UserStatus.ACTIVE ||
      !(await argon2.verify(user.passwordHash, dto.password)) ||
      !user.memberships.length
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException('Please verify your email before logging in.');
    }

    const membership = dto.organizationId
      ? user.memberships.find((item) => item.organizationId === dto.organizationId)
      : user.memberships[0];
    if (!membership) throw new UnauthorizedException('Invalid email or password');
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
    let user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        emailVerifiedAt: true,
        memberships: {
          orderBy: { joinedAt: 'asc' },
          select: { organizationId: true },
        },
      },
    });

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

      user = await this.prisma.$transaction(async (transaction) => {
        const roleIds = new Map<RoleCode, string>();
        const roleNames: Record<RoleCode, string> = {
          OWNER: 'Owner',
          ADMIN: 'Admin',
          MEMBER: 'Member',
          GUEST: 'Guest',
        };

        for (const roleCode of Object.values(RoleCode)) {
          const role = await transaction.role.upsert({
            where: { code: roleCode },
            create: { code: roleCode, name: roleNames[roleCode] },
            update: {},
          });
          roleIds.set(roleCode, role.id);

          for (const permissionKey of DEFAULT_ROLE_PERMISSIONS[roleCode]) {
            const permission = await transaction.permission.upsert({
              where: { key: permissionKey },
              create: { key: permissionKey },
              update: {},
            });
            await transaction.rolePermission.upsert({
              where: {
                roleId_permissionId: { roleId: role.id, permissionId: permission.id },
              },
              create: { roleId: role.id, permissionId: permission.id },
              update: {},
            });
          }
        }

        const newUser = await transaction.user.create({
          data: {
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
          data: { name: `${name}'s Workspace`, slug },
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
      });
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

        const ownerRole = await this.prisma.role.findUnique({
          where: { code: RoleCode.OWNER },
          select: { id: true },
        });

        const organization = await this.prisma.organization.create({
          data: { name: `${user.fullName}'s Workspace`, slug },
          select: { id: true },
        });

        if (ownerRole) {
          await this.prisma.organizationMember.create({
            data: {
              userId: user.id,
              organizationId: organization.id,
              roleId: ownerRole.id,
            },
          });
        }

        user = {
          ...user,
          memberships: [{ organizationId: organization.id }],
        };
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
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      session.user.status !== UserStatus.ACTIVE ||
      !session.user.emailVerifiedAt ||
      !session.organizationId
    ) {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: session.organizationId,
          userId: session.userId,
        },
      },
      select: { id: true },
    });
    if (!membership) throw new UnauthorizedException('Workspace access has been revoked');

    const refreshTokenNew = randomBytes(48).toString('base64url');
    const refreshHash = this.hashToken(refreshTokenNew);
    const expiresAt = this.refreshExpiry();
    const rotation = await this.prisma.session.updateMany({
      where: {
        id: session.id,
        refreshHash: oldHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { refreshHash, expiresAt, userAgent: request.userAgent, ipAddress: request.ip },
    });
    if (rotation.count !== 1) {
      await this.prisma.session.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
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
      user: {
        id: session.user.id,
        email: session.user.email,
        fullName: session.user.fullName,
      },
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async createSession(
    user: { id: string; email: string; fullName: string },
    organizationId: string,
    request: { ip?: string; userAgent?: string },
  ): Promise<AuthResult> {
    const refreshToken = randomBytes(48).toString('base64url');
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        organizationId,
        refreshHash: this.hashToken(refreshToken),
        expiresAt: this.refreshExpiry(),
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
      user,
    };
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

  private refreshExpiry(): Date {
    const expires = new Date();
    expires.setDate(expires.getDate() + this.config.refreshTokenTtlDays);
    return expires;
  }
}
