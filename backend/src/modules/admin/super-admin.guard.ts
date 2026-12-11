import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../database/prisma.service';

/** Lets through only users whose email is listed in SUPER_ADMIN_EMAILS. */
@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    if (!request.user || !(await isSuperAdmin(this.prisma, this.config, request.user.userId))) {
      throw new ForbiddenException('Only super admins can open this page');
    }
    return true;
  }
}

export async function isSuperAdmin(
  prisma: PrismaService,
  config: AppConfig,
  userId: string,
): Promise<boolean> {
  const allowed = config.superAdminEmails;
  if (allowed.length === 0) return false;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, status: true },
  });
  return Boolean(user && user.status === 'ACTIVE' && allowed.includes(user.email.toLowerCase()));
}
