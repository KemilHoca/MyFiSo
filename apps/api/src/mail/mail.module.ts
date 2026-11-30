import { Module } from '@nestjs/common';
import { MailService } from './mail.service.js';
import { MAIL_TRANSPORT, SmtpMailTransport } from './mail.transport.js';

@Module({
  providers: [MailService, { provide: MAIL_TRANSPORT, useClass: SmtpMailTransport }],
  exports: [MailService],
})
export class MailModule {}
