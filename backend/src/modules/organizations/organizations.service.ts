import { Injectable, NotFoundException } from '@nestjs/common';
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

  updateName(user: AuthenticatedUser, organizationId: string, name: string) {
    if (organizationId !== user.organizationId) {
      throw new NotFoundException('Organization not found');
    }

    return this.prisma.organization.update({
      where: { id: organizationId },
      data: { name },
      select: { id: true, name: true, slug: true, defaultCurrency: true },
    });
  }
}
