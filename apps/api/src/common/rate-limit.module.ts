import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

/**
 * Per-IP rate limiting (in memory; one API instance, see threat model R4). Routes tighten
 * the default with `@Throttle`. Account-level lockout is persisted separately.
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
        skipIf: () => !env.RATE_LIMIT_ENABLED,
      }),
    }),
  ],
  // Registered before the auth guard so abusive clients are rejected without a DB lookup.
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class RateLimitModule {}
