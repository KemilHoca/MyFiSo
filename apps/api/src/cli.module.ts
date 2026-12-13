import { Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { IdentityModule } from './identity/identity.module.js';
import { MailModule } from './mail/mail.module.js';
import { QueueModule } from './queue/queue.module.js';

/** Server CLI composition: same services as the API, no HTTP server. */
@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    QueueModule.forRoot('producer'),
    AuditModule,
    MailModule,
    IdentityModule,
  ],
})
export class CliModule {}
