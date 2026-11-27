import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

export interface PrismaServiceOptions {
  databaseUrl?: string;
  isProduction?: boolean;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(options?: PrismaServiceOptions) {
    super(
      options?.databaseUrl
        ? {
            datasourceUrl: options.databaseUrl,
            log: options.isProduction ? ['error'] : ['warn', 'error'],
          }
        : undefined,
    );
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
