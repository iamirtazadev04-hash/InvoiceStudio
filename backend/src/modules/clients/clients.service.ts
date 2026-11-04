import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthenticatedUser, search?: string) {
    const where: Prisma.ClientWhereInput = {
      organizationId: user.organizationId,
      deletedAt: null,
    };
    if (search?.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { company: { contains: search.trim(), mode: 'insensitive' } },
        { email: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }
    return this.prisma.client.findMany({
      where,
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async create(user: AuthenticatedUser, dto: CreateClientDto) {
    return this.prisma.client.create({
      data: { ...dto, organizationId: user.organizationId },
    });
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, organizationId: user.organizationId, deletedAt: null },
    });
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateClientDto) {
    await this.findOne(user, id);
    return this.prisma.client.update({
      where: { id },
      data: dto,
    });
  }

  async remove(user: AuthenticatedUser, id: string): Promise<void> {
    await this.findOne(user, id);
    await this.prisma.client.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
