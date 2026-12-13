import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ownerClaimRequestSchema } from '@myfiso/domain';
import type { z } from 'zod';
import { ZodBody } from '../common/openapi.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { CurrentAuth, Meta } from './decorators.js';
import { OwnerService } from './owner.service.js';

@ApiTags('auth')
@Controller('auth/owner')
export class OwnerController {
  constructor(private readonly owners: OwnerService) {}

  /** Redeems the one-time code from `owner:bootstrap-code` (ADR-0014). */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('claim')
  @HttpCode(204)
  @ZodBody(ownerClaimRequestSchema)
  async claim(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(ownerClaimRequestSchema))
    body: z.output<typeof ownerClaimRequestSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<void> {
    await this.owners.claim(auth, body.code, meta);
  }
}
