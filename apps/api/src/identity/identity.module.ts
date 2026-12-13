import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MailModule } from '../mail/mail.module.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { EmailTokenService } from './email-token.service.js';
import { LoginChallengeService } from './login-challenge.service.js';
import { MfaService } from './mfa.service.js';
import { OwnerController } from './owner.controller.js';
import { OwnerService } from './owner.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';
import { TwoFactorController } from './two-factor.controller.js';
import { TwoFactorService } from './two-factor.service.js';

@Module({
  imports: [MailModule],
  controllers: [AuthController, TwoFactorController, OwnerController],
  providers: [
    AuthService,
    SessionService,
    EmailTokenService,
    PasswordService,
    MfaService,
    LoginChallengeService,
    TwoFactorService,
    OwnerService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [SessionService, OwnerService, AuthService, PasswordService, EmailTokenService],
})
export class IdentityModule {}
