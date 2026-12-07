import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { AppConfig } from '../../../config/configuration';
import { formatLogEvent } from '../../../common/logging/log-redaction';
import { PrismaService } from '../../../database/prisma.service';

const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const REVOKED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class SessionCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SessionCleanupService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test') return;
    this.timer = setInterval(() => {
      void this.cleanupExpiredSessions().catch((error: unknown) => {
        this.logger.warn(
          formatLogEvent({
            event: 'session_cleanup_failed',
            errorName: error instanceof Error ? error.name : 'UnknownError',
          }),
        );
      });
    }, CLEANUP_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  async cleanupExpiredSessions(now = new Date()): Promise<number> {
    const revokedCutoff = new Date(now.getTime() - REVOKED_RETENTION_MS);
    const result = await this.prisma.session.deleteMany({
      where: {
        OR: [
          { expiresAt: { lte: now } },
          { absoluteExpiresAt: { lte: now } },
          { revokedAt: { lte: revokedCutoff } },
        ],
      },
    });
    return result.count;
  }
}
