import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { AccountMaintenanceService } from './account-maintenance.service.js';

/** Scheduled account jobs; imported by the worker process only. */
@Module({
  imports: [MailModule],
  providers: [AccountMaintenanceService],
  exports: [AccountMaintenanceService],
})
export class AccountMaintenanceModule {}
