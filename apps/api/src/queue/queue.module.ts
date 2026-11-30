import { type DynamicModule, Module } from '@nestjs/common';
import { QUEUE_ROLE, type QueueRole, QueueService } from './queue.service.js';

@Module({})
export class QueueModule {
  /**
   * `producer` (API): only enqueues jobs. `worker`: also runs pg-boss maintenance and
   * the job handlers registered by domain modules.
   */
  static forRoot(role: QueueRole): DynamicModule {
    return {
      module: QueueModule,
      global: true,
      providers: [{ provide: QUEUE_ROLE, useValue: role }, QueueService],
      exports: [QueueService],
    };
  }
}
