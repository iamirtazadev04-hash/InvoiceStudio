import { Global, Module } from '@nestjs/common';
import { AppConfig } from '../config/configuration';
import { ConfigurationModule } from '../config/configuration.module';
import { PrismaService } from './prisma.service';
import { TenantTransactionContext } from './tenant-transaction-context';

@Global()
@Module({
  imports: [ConfigurationModule],
  providers: [
    TenantTransactionContext,
    {
      provide: PrismaService,
      inject: [AppConfig, TenantTransactionContext],
      useFactory: (config: AppConfig, tenantContext: TenantTransactionContext) =>
        new PrismaService({
          isProduction: config.isProduction,
        }, tenantContext),
    },
  ],
  exports: [PrismaService, TenantTransactionContext],
})
export class PrismaModule {}
