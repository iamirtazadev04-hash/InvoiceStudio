import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import Redis from 'ioredis';
import { AppThrottlerGuard } from './common/guards/app-throttler.guard';
import { RedisThrottlerStorage } from './common/throttler/redis-throttler.storage';
import { AuthGuard } from './common/guards/auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { AppConfig, validateEnvironment } from './config/configuration';
import { ConfigurationModule } from './config/configuration.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientsModule } from './modules/clients/clients.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HealthModule } from './modules/health/health.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { SettingsModule } from './modules/settings/settings.module';
import { PrismaModule } from './database/prisma.module';
import { TenantRlsInterceptor } from './database/tenant-rls.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validate: validateEnvironment,
    }),
    ConfigurationModule,
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigurationModule],
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        secret: config.accessTokenSecret,
        signOptions: {
          expiresIn: config.accessTokenTtlSeconds,
          algorithm: 'HS256',
        },
      }),
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigurationModule],
      inject: [AppConfig],
      useFactory: (config: AppConfig) => {
        const throttlers = [{ ttl: 60_000, limit: 120 }];
        if (!config.redisUrl) {
          if (config.isProduction) {
            throw new Error('Production rate limiting requires REDIS_URL');
          }
          return { throttlers };
        }

        const client = new Redis(config.redisUrl, {
          connectionName: 'invoice-studio-throttler',
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
          connectTimeout: 2_000,
          commandTimeout: 1_500,
          // Bound reconnection frequency; request commands still fail after one retry/timeout.
          retryStrategy: (times) =>
            Math.min(times * 200, 1_000),
        });
        client.on('error', () => {
          // Command failures are handled and logged by RedisThrottlerStorage.
        });

        return {
          throttlers,
          storage: new RedisThrottlerStorage(client, {
            failClosed: config.isProduction,
            timeoutMs: 1_500,
            namespace: config.environment,
          }),
        };
      },
    }),
    PrismaModule,
    AuthModule,
    AdminModule,
    ClientsModule,
    DashboardModule,
    InvoicesModule,
    InvitationsModule,
    NotificationsModule,
    OrganizationsModule,
    SettingsModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_INTERCEPTOR, useClass: TenantRlsInterceptor },
  ],
})
export class AppModule {}
