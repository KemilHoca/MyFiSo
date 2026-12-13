import { Controller, Get, HttpCode, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../database/prisma.service.js';
import { Public } from '../identity/decorators.js';

export interface HealthStatus {
  status: 'ok';
  checks?: { database: 'up' };
}

@ApiTags('health')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Liveness: the process is running. Does not touch dependencies. */
  @Get()
  @HttpCode(200)
  @ApiOkResponse({ description: 'API process is alive' })
  live(): HealthStatus {
    return { status: 'ok' };
  }

  /** Readiness: required dependencies (PostgreSQL) are reachable. */
  @Get('ready')
  @ApiOkResponse({ description: 'API and database are ready' })
  @ApiServiceUnavailableResponse({ description: 'A required dependency is unavailable' })
  async ready(): Promise<HealthStatus> {
    try {
      await this.prisma.ping();
      return { status: 'ok', checks: { database: 'up' } };
    } catch (error) {
      // Log the error class only; driver messages may include connection details.
      this.logger.warn(
        `Database readiness check failed (${error instanceof Error ? error.name : 'unknown'})`,
      );
      throw new ServiceUnavailableException({ status: 'error', checks: { database: 'down' } });
    }
  }
}
