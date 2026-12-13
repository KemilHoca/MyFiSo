import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type MfaSetupResponse,
  mfaConfirmRequestSchema,
  type RecoveryCodesResponse,
} from '@myfiso/domain';
import type { z } from 'zod';
import { ZodBody } from '../common/openapi.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { AllowDuringMfaSetup, CurrentAuth, Meta } from './decorators.js';
import { TwoFactorService } from './two-factor.service.js';

const CODE_ATTEMPTS = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth/2fa')
export class TwoFactorController {
  constructor(private readonly twoFactor: TwoFactorService) {}

  /** Starts enrolment. Requires a password or 2FA confirmation from the last 10 minutes. */
  @AllowDuringMfaSetup()
  @Post('setup')
  @HttpCode(200)
  setup(@CurrentAuth() auth: AuthContext): Promise<MfaSetupResponse> {
    return this.twoFactor.setup(auth);
  }

  /** Activates 2FA with a first code and returns recovery codes (shown once). */
  @AllowDuringMfaSetup()
  @Throttle(CODE_ATTEMPTS)
  @Post('confirm')
  @HttpCode(200)
  @ZodBody(mfaConfirmRequestSchema)
  confirm(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(mfaConfirmRequestSchema))
    body: z.output<typeof mfaConfirmRequestSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<RecoveryCodesResponse> {
    return this.twoFactor.confirm(auth, body.code, meta);
  }

  /** Replaces all recovery codes. Requires recent re-authentication. */
  @Post('recovery-codes')
  @HttpCode(200)
  regenerate(
    @CurrentAuth() auth: AuthContext,
    @Meta() meta: RequestMeta,
  ): Promise<RecoveryCodesResponse> {
    return this.twoFactor.regenerateRecoveryCodes(auth, meta);
  }

  /** Turns 2FA off (not allowed for Owner/Admin). Requires recent re-authentication. */
  @Post('disable')
  @HttpCode(204)
  disable(@CurrentAuth() auth: AuthContext, @Meta() meta: RequestMeta): Promise<void> {
    return this.twoFactor.disable(auth, meta);
  }
}
