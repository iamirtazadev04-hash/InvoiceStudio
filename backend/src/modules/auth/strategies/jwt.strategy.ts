import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { UserStatus } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfig } from '../../../config/configuration';
import { AuthenticatedUser } from '../../../common/guards/auth.guard';
import { PrismaService } from '../../../database/prisma.service';

interface AccessTokenPayload {
  sub?: unknown;
  sid?: unknown;
  org?: unknown;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: AppConfig,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['HS256'],
      secretOrKey: config.accessTokenSecret,
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string' ||
      typeof payload.org !== 'string'
    ) {
      throw new UnauthorizedException('The access token is invalid');
    }

    const session = await this.prisma.session.findFirst({
      where: {
        id: payload.sid,
        userId: payload.sub,
        organizationId: payload.org,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: {
          status: UserStatus.ACTIVE,
          emailVerifiedAt: { not: null },
        },
      },
      include: {
        user: {
          include: {
            memberships: {
              where: { organizationId: payload.org },
              include: {
                role: { include: { permissions: { include: { permission: true } } } },
              },
            },
          },
        },
      },
    });
    const membership = session?.user.memberships[0];
    if (!session || !membership) {
      throw new UnauthorizedException('The session is no longer active');
    }

    return {
      userId: session.userId,
      sessionId: session.id,
      organizationId: payload.org,
      roleCode: membership.role.code,
      permissions: membership.role.permissions.map((item) => item.permission.key),
    };
  }
}
