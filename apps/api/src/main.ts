import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const env = app.get<Env>(ENV);
  await app.listen(env.PORT);
  Logger.log(`API listening on port ${String(env.PORT)}`, 'Bootstrap');
}

await bootstrap();
