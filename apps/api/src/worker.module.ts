import { Module } from '@nestjs/common';
import { AccountMaintenanceModule } from './account/account-maintenance.module.js';
import { AuditModule } from './audit/audit.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { LoggingModule } from './logging/logging.module.js';
import { MailModule } from './mail/mail.module.js';
import { QueueModule } from './queue/queue.module.js';

/** Worker process composition (ADR-0001): same codebase as the API, no HTTP server. */
@Module({
  imports: [
    ConfigModule,
    LoggingModule,
    DatabaseModule,
    QueueModule.forRoot('worker'),
    AuditModule,
    MailModule,
    AccountMaintenanceModule,
  ],
})
export class WorkerModule {}
