import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { PgBoss } from 'pg-boss';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

/**
 * Thin wrapper around pg-boss (ADR-0004). Domain modules register their jobs through this
 * service so the queue technology can be replaced without touching domain code.
 * Job payloads must contain identifiers only, never private library content.
 */
@Injectable()
export class QueueService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(QueueService.name);
  private readonly boss: PgBoss;

  constructor(@Inject(ENV) env: Env) {
    this.boss = new PgBoss({ connectionString: env.DATABASE_URL, schema: 'pgboss' });
    this.boss.on('error', (error) => {
      this.logger.error(`pg-boss error (${error.name})`);
    });
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.boss.start();
    this.logger.log('Queue started');
  }

  async onApplicationShutdown(): Promise<void> {
    await this.boss.stop({ graceful: true });
    this.logger.log('Queue stopped');
  }

  /** Installed pg-boss schema version; used by readiness checks and spikes. */
  async schemaVersion(): Promise<number | null> {
    return this.boss.schemaVersion();
  }
}
