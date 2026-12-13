import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type AcceptedResponse,
  type AccountDeletionResponse,
  changeEmailRequestSchema,
  changePasswordRequestSchema,
  type ProfileResponse,
  type RevokedSessionsResponse,
  type SessionListResponse,
  tokenRequestSchema,
  updateProfileRequestSchema,
} from '@myfiso/domain';
import type { Response } from 'express';
import type { z } from 'zod';
import { ZodBody } from '../common/openapi.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import type { AuthContext, RequestMeta } from '../identity/auth.types.js';
import { clearSessionCookies } from '../identity/cookies.js';
import {
  AllowDuringDeletionPending,
  CurrentAuth,
  Meta,
  Public,
  RequireVerifiedEmail,
} from '../identity/decorators.js';
import { AccountService } from './account.service.js';

const STRICT = { default: { limit: 5, ttl: 60_000 } };
const MODERATE = { default: { limit: 30, ttl: 60_000 } };

@ApiTags('account')
@Controller('account')
export class AccountController {
  constructor(
    private readonly account: AccountService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get('profile')
  profile(@CurrentAuth() auth: AuthContext): Promise<ProfileResponse> {
    return this.account.profile(auth.userId);
  }

  /** Partial update. Claiming a username needs a verified e-mail address. */
  @RequireVerifiedEmail()
  @Throttle(MODERATE)
  @Patch('profile')
  @ZodBody(updateProfileRequestSchema)
  updateProfile(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(updateProfileRequestSchema))
    body: z.output<typeof updateProfileRequestSchema>,
  ): Promise<ProfileResponse> {
    return this.account.updateProfile(auth, body);
  }

  /** Requires recent re-authentication. The answer does not reveal whether the address is used. */
  @RequireVerifiedEmail()
  @Throttle(STRICT)
  @Post('email')
  @HttpCode(202)
  @ZodBody(changeEmailRequestSchema)
  async changeEmail(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(changeEmailRequestSchema))
    body: z.output<typeof changeEmailRequestSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<AcceptedResponse> {
    await this.account.requestEmailChange(auth, body.newEmail, meta);
    return { status: 'accepted' };
  }

  @Public()
  @Throttle(MODERATE)
  @Post('email/confirm')
  @HttpCode(204)
  @ZodBody(tokenRequestSchema)
  confirmEmail(
    @Body(new ZodValidationPipe(tokenRequestSchema)) body: z.output<typeof tokenRequestSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    return this.account.confirmEmailChange(body.token, meta);
  }

  /** Requires recent re-authentication; other sessions are signed out. */
  @Throttle(STRICT)
  @Post('password')
  @HttpCode(204)
  @ZodBody(changePasswordRequestSchema)
  changePassword(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(changePasswordRequestSchema))
    body: z.output<typeof changePasswordRequestSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    return this.account.changePassword(auth, body.newPassword, meta);
  }

  @Get('sessions')
  sessions(@CurrentAuth() auth: AuthContext): Promise<SessionListResponse> {
    return this.account.listSessions(auth);
  }

  /** Ends one of the caller's sessions; ending the current one also clears its cookies. */
  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(
    @CurrentAuth() auth: AuthContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.account.revokeSession(auth, id, meta);
    if (id === auth.sessionId && auth.client === 'web') clearSessionCookies(res, this.env);
  }

  @Post('sessions/revoke-others')
  @HttpCode(200)
  revokeOthers(
    @CurrentAuth() auth: AuthContext,
    @Meta() meta: RequestMeta,
  ): Promise<RevokedSessionsResponse> {
    return this.account.revokeOtherSessions(auth, meta);
  }

  /** Temporary closing. Requires recent re-authentication; signs out everywhere. */
  @Post('deactivate')
  @HttpCode(204)
  async deactivate(
    @CurrentAuth() auth: AuthContext,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.account.deactivate(auth, meta);
    if (auth.client === 'web') clearSessionCookies(res, this.env);
  }

  /** Schedules permanent deletion in 14 days. Requires recent re-authentication. */
  @Post('deletion')
  @HttpCode(200)
  requestDeletion(
    @CurrentAuth() auth: AuthContext,
    @Meta() meta: RequestMeta,
  ): Promise<AccountDeletionResponse> {
    return this.account.requestDeletion(auth, meta);
  }

  @AllowDuringDeletionPending()
  @Post('deletion/cancel')
  @HttpCode(204)
  cancelDeletion(@CurrentAuth() auth: AuthContext, @Meta() meta: RequestMeta): Promise<void> {
    return this.account.cancelDeletion(auth, meta);
  }
}
