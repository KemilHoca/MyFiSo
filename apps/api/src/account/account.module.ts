import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { MailModule } from '../mail/mail.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';

/** The signed-in user's own profile, credentials, sessions and account lifecycle (PRD §5). */
@Module({
  imports: [IdentityModule, MailModule],
  controllers: [AccountController],
  providers: [AccountService],
})
export class AccountModule {}
