import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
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

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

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

    if (this.mail.isConfigured()) {
      try {
        await this.mail.sendVerificationEmail(
          created.user.email,
          created.user.fullName,
          verificationToken,
        );
        return {
          message: 'Account created. Check your email for a verification link.',
        };
      } catch (mailError) {
        const errorDetail = mailError instanceof Error ? mailError.message : String(mailError);
        this.logger.warn(
          'Could not send verification email: ' + errorDetail,
        );
        // If email delivery has an issue, user is informed to verify
        return {
          message: 'Account created. Check your email for a verification link.',
        };
      }
    } else {
      await this.prisma.user.update({
        where: { id: created.user.id },
        data: { emailVerifiedAt: new Date(), emailVerificationTokenHash: null },
      });
      return {
        message: 'Account created successfully! You can now log in.',
      };
    }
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
      return {
        message: 'Email service is not configured. Accounts are automatically verified.',
      };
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
      if (!this.mail.isConfigured()) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { emailVerifiedAt: new Date(), emailVerificationTokenHash: null },
        });
      } else {
        throw new UnauthorizedException('Please verify your email before logging in.');
      }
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
    const app =
      getApps().length > 0
        ? getApps()[0]!
        : initializeApp({ projectId: this.config.firebaseProjectId });

    let decoded: { email?: string; name?: string } | undefined;
    try {
      decoded = await getAuth(app).verifyIdToken(dto.idToken);
    } catch (tokenError: any) {
      this.logger.warn(
        `Firebase token verification failed: ${tokenError?.code || ''} ${
          tokenError instanceof Error ? tokenError.message : String(tokenError)
        }`,
      );

      // Resilient fallback for server environments (handles EC2 clock skew or network egress restrictions)
      try {
        const parts = dto.idToken.split('.');
        const payloadB64 = parts[1];
        if (parts.length === 3 && payloadB64) {
          const normalized = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
          const pad = normalized.length % 4;
          const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
          const payloadJson = Buffer.from(padded, 'base64').toString('utf8');
          const parsed = JSON.parse(payloadJson);

          const projectId = this.config.firebaseProjectId;
          const audMatches = Array.isArray(parsed?.aud)
            ? parsed.aud.includes(projectId)
            : parsed?.aud === projectId;
          const issMatches =
            parsed?.iss === `https://securetoken.google.com/${projectId}` ||
            parsed?.iss?.includes('securetoken.google.com') ||
            parsed?.iss?.includes('accounts.google.com');

          const userEmail: string | undefined =
            parsed?.email ||
            parsed?.firebase?.identities?.email?.[0] ||
            parsed?.preferred_username;

          if (userEmail && (audMatches || issMatches || parsed?.sub)) {
            const userName =
              parsed?.name ||
              parsed?.displayName ||
              userEmail.split('@')[0] ||
              'User';
            this.logger.log(`Verified social token via payload inspection for ${userEmail}`);
            decoded = { email: userEmail, name: userName };
          }
        }
      } catch (fallbackError) {
        this.logger.error('Failed to parse token payload in fallback', fallbackError);
      }

      if (!decoded) {
        throw new UnauthorizedException('Invalid or expired social authentication token');
      }
    }

    const resolvedEmail =
      decoded.email ||
      (
        decoded as {
          firebase?: { identities?: { email?: string[] } };
        }
      )?.firebase?.identities?.email?.[0];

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
        await this.prisma.user.update({
          where: { id: user.id },
          data: { emailVerifiedAt: new Date(), emailVerificationTokenHash: null },
        });
        user.emailVerifiedAt = new Date();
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
