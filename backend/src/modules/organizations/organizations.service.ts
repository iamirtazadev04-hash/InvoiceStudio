import { Injectable } from '@nestjs/common';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  listForUser(user: AuthenticatedUser) {
    return this.prisma.organizationMember.findMany({
      where: { userId: user.userId },
      orderBy: { joinedAt: 'asc' },
      select: {
        organization: {
          select: { id: true, name: true, slug: true, defaultCurrency: true },
        },
        role: { select: { code: true, name: true } },
      },
    });
  }
}
