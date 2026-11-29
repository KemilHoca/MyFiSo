import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { QueueService } from './queue/queue.service.js';
import { WorkerModule } from './worker.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
  await app.init();

  const version = await app.get(QueueService).schemaVersion();
  Logger.log(`Worker ready (pg-boss schema version ${String(version)})`, 'Bootstrap');
}

await bootstrap();
