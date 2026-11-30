import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { QueueService } from './queue/queue.service.js';
import { WorkerModule } from './worker.module.js';

async function bootstrap(): Promise<void> {
  // Nest types its options as classes; plain option objects are the documented usage.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  const logger = app.get(Logger);
  app.useLogger(logger);
  app.enableShutdownHooks();
  await app.init();

  const version = await app.get(QueueService).schemaVersion();
  logger.log(`Worker ready (pg-boss schema version ${String(version)})`, 'Bootstrap');
}

await bootstrap();
