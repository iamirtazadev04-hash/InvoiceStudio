import { Global, Module } from '@nestjs/common';
import { AppConfig } from '../config/configuration';
import { ConfigurationModule } from '../config/configuration.module';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  imports: [ConfigurationModule],
  providers: [
    {
      provide: PrismaService,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        new PrismaService({
          databaseUrl: config.databaseUrl,
          isProduction: config.isProduction,
        }),
    },
  ],
  exports: [PrismaService],
})
export class PrismaModule {}
