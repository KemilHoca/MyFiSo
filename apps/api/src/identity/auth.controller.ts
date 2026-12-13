import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type AcceptedResponse,
  consentRequestSchema,
  emailOnlyRequestSchema,
  loginMfaRequestSchema,
  type LoginResponse,
  loginRequestSchema,
  type NativeTokens,
  reauthenticateRequestSchema,
  refreshRequestSchema,
  registerRequestSchema,
  resetPasswordRequestSchema,
  type SessionResponse,
  tokenRequestSchema,
} from '@myfiso/domain';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { ZodBody } from '../common/openapi.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AuthService, type LoginResult } from './auth.service.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { clearSessionCookies, cookieNames, readCookie, setSessionCookies } from './cookies.js';
import { randomSecret } from './crypto.util.js';
import {
  AllowDuringDeletionPending,
  AllowDuringMfaSetup,
  CurrentAuth,
  Meta,
  Public,
} from './decorators.js';

const ACCEPTED: AcceptedResponse = { status: 'accepted' };
const STRICT = { default: { limit: 5, ttl: 60_000 } };
const LOGIN = { default: { limit: 10, ttl: 60_000 } };
const MODERATE = { default: { limit: 30, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @Throttle(STRICT)
  @Post('register')
  @HttpCode(202)
  @ZodBody(registerRequestSchema)
  async register(
    @Body(new ZodValidationPipe(registerRequestSchema))
    body: z.output<typeof registerRequestSchema>,
  ): Promise<AcceptedResponse> {
    await this.auth.register(body);
    return ACCEPTED;
  }

  @Public()
  @Throttle(MODERATE)
  @Post('verify-email')
  @HttpCode(204)
  @ZodBody(tokenRequestSchema)
  async verifyEmail(
    @Body(new ZodValidationPipe(tokenRequestSchema)) body: z.output<typeof tokenRequestSchema>,
  ): Promise<void> {
    await this.auth.verifyEmail(body.token);
  }

  @Public()
  @Throttle(STRICT)
  @Post('resend-verification')
  @HttpCode(202)
  @ZodBody(emailOnlyRequestSchema)
  async resendVerification(
    @Body(new ZodValidationPipe(emailOnlyRequestSchema))
    body: z.output<typeof emailOnlyRequestSchema>,
  ): Promise<AcceptedResponse> {
    await this.auth.resendVerification(body.email);
    return ACCEPTED;
  }

  @Public()
  @Throttle(LOGIN)
  @Post('login')
  @HttpCode(200)
  @ZodBody(loginRequestSchema)
  async login(
    @Body(new ZodValidationPipe(loginRequestSchema)) body: z.output<typeof loginRequestSchema>,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    return this.finishLogin(await this.auth.login(body, meta), res);
  }

  /** Second step for accounts with 2FA: authenticator code or a recovery code. */
  @Public()
  @Throttle(LOGIN)
  @Post('login/mfa')
  @HttpCode(200)
  @ZodBody(loginMfaRequestSchema)
  async loginMfa(
    @Body(new ZodValidationPipe(loginMfaRequestSchema))
    body: z.output<typeof loginMfaRequestSchema>,
    @Meta() meta: RequestMeta,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    return this.finishLogin(await this.auth.loginMfa(body, meta), res);
  }

  /** Confirms identity again; critical actions are allowed for the next 10 minutes. */
  @AllowDuringMfaSetup()
  @Throttle(LOGIN)
  @Post('reauthenticate')
  @HttpCode(204)
  @ZodBody(reauthenticateRequestSchema)
  async reauthenticate(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(reauthenticateRequestSchema))
    body: z.output<typeof reauthenticateRequestSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.auth.reauthenticate(auth, body, meta);
  }

  private finishLogin({ response, session }: LoginResult, res: Response): LoginResponse {
    if (response.status === 'authenticated' && session?.cookieToken) {
      const csrf = randomSecret();
      setSessionCookies(res, this.env, {
        session: session.cookieToken,
        csrf,
        expiresAt: session.absoluteExpiresAt,
      });
      response.csrfToken = csrf;
    }
    return response;
  }

  @Public()
  @Throttle(MODERATE)
  @Post('refresh')
  @HttpCode(200)
  @ZodBody(refreshRequestSchema)
  refresh(
    @Body(new ZodValidationPipe(refreshRequestSchema)) body: z.output<typeof refreshRequestSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<NativeTokens> {
    return this.auth.refresh(body.refreshToken, meta);
  }

  @AllowDuringMfaSetup()
  @AllowDuringDeletionPending()
  @Post('logout')
  @HttpCode(204)
  async logout(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(auth);
    if (auth.client === 'web') clearSessionCookies(res, this.env);
  }

  /** Current user; for web sessions also returns the CSRF token to keep in memory. */
  @AllowDuringMfaSetup()
  @AllowDuringDeletionPending()
  @Get('session')
  async session(@CurrentAuth() auth: AuthContext, @Req() req: Request): Promise<SessionResponse> {
    const response: SessionResponse = { user: await this.auth.me(auth.userId) };
    if (auth.client === 'web') {
      const csrf = readCookie(req, cookieNames(this.env).csrf);
      if (csrf) response.csrfToken = csrf;
    }
    return response;
  }

  @Public()
  @Throttle(STRICT)
  @Post('password/forgot')
  @HttpCode(202)
  @ZodBody(emailOnlyRequestSchema)
  async forgotPassword(
    @Body(new ZodValidationPipe(emailOnlyRequestSchema))
    body: z.output<typeof emailOnlyRequestSchema>,
  ): Promise<AcceptedResponse> {
    await this.auth.forgotPassword(body.email);
    return ACCEPTED;
  }

  @Public()
  @Throttle(LOGIN)
  @Post('password/reset')
  @HttpCode(204)
  @ZodBody(resetPasswordRequestSchema)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordRequestSchema))
    body: z.output<typeof resetPasswordRequestSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.auth.resetPassword(body.token, body.newPassword, meta);
  }

  @AllowDuringMfaSetup()
  @Post('consent')
  @HttpCode(204)
  @ZodBody(consentRequestSchema)
  async consent(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(consentRequestSchema)) body: z.output<typeof consentRequestSchema>,
  ): Promise<void> {
    await this.auth.acceptConsent(auth.userId, body.acceptedDocuments);
  }
}
