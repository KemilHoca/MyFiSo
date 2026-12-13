import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { type Job, PgBoss, type QueueOptions, type SendOptions } from 'pg-boss';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

export const QUEUE_ROLE = Symbol('QUEUE_ROLE');
export type QueueRole = 'producer' | 'worker';

export interface QueueDefinition {
  name: string;
  options?: QueueOptions;
  /** Cron expression (UTC). The worker creates one job per tick through the pg-boss scheduler. */
  cron?: string;
}

type Handler<T> = (job: Job<T>) => Promise<void>;

/**
 * Thin wrapper around pg-boss (ADR-0004). Domain modules declare their queues and handlers
 * through this service so the queue technology can be replaced without touching domain code.
 * Job payloads must never contain private library content. Payloads that carry short-lived
 * secrets (e-mail links) must use queues with a short `deleteAfterSeconds`.
 */
@Injectable()
export class QueueService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(QueueService.name);
  private readonly boss: PgBoss;
  private readonly definitions = new Map<string, QueueDefinition>();
  private readonly handlers = new Map<string, Handler<never>>();
  private started = false;

  constructor(
    @Inject(ENV) env: Env,
    @Inject(QUEUE_ROLE) private readonly role: QueueRole,
  ) {
    const isWorker = role === 'worker';
    this.boss = new PgBoss({
      connectionString: env.DATABASE_URL,
      schema: 'pgboss',
      supervise: isWorker,
      schedule: isWorker,
    });
    this.boss.on('error', (error) => {
      this.logger.error(`pg-boss error (${error.name})`);
    });
  }

  /** Declares a queue. Call from a module's constructor or `onModuleInit`. */
  define(definition: QueueDefinition): void {
    this.definitions.set(definition.name, definition);
  }

  /** Registers a job handler; only the worker process runs handlers. */
  handle<T>(name: string, handler: Handler<T>): void {
    this.handlers.set(name, handler);
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.boss.start();
    this.started = true;
    for (const definition of this.definitions.values()) {
      await this.ensureQueue(definition);
    }
    if (this.role === 'worker') {
      for (const definition of this.definitions.values()) {
        if (definition.cron) await this.boss.schedule(definition.name, definition.cron);
      }
      for (const [name, handler] of this.handlers) {
        await this.boss.work<never>(name, async ([job]) => {
          if (job) await handler(job);
        });
      }
    }
    this.logger.log(`Queue started (${this.role})`);
  }

  async onApplicationShutdown(): Promise<void> {
    if (!this.started) return;
    await this.boss.stop({ graceful: true });
    this.logger.log('Queue stopped');
  }

  async send(name: string, data: object, options?: SendOptions): Promise<string | null> {
    if (!this.definitions.has(name)) throw new Error(`Queue "${name}" is not defined`);
    return options ? this.boss.send(name, data, options) : this.boss.send(name, data);
  }

  /** Installed pg-boss schema version; used by readiness checks and spikes. */
  async schemaVersion(): Promise<number | null> {
    return this.boss.schemaVersion();
  }

  private async ensureQueue({ name, options }: QueueDefinition): Promise<void> {
    if (await this.boss.getQueue(name)) {
      if (options) await this.boss.updateQueue(name, options);
      return;
    }
    try {
      await this.boss.createQueue(name, options ?? {});
    } catch (error) {
      // Another process may have created it concurrently.
      if (!(error instanceof Error && error.message.includes('already exists'))) throw error;
    }
  }
}
