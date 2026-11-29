import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { QueueModule } from './queue/queue.module.js';

/** Worker process composition (ADR-0001): same codebase as the API, no HTTP server. */
@Module({
  imports: [ConfigModule, DatabaseModule, QueueModule],
})
export class WorkerModule {}
