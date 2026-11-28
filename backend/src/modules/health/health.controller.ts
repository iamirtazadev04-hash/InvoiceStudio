import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../database/prisma.service';
import { formatLogEvent } from '../../common/logging/log-redaction';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Public()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', dependencies: { postgres: 'ok' } };
    } catch (error) {
      this.logger.error(formatLogEvent({
        event: 'postgres_health_check_failed',
        errorName: error instanceof Error ? error.name : 'UnknownError',
        error: error instanceof Error ? error.message : undefined,
      }));
      throw new ServiceUnavailableException({
        status: 'unavailable',
        dependencies: { postgres: 'unavailable' },
      });
    }
  }
}
