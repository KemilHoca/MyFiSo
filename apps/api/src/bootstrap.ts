import { type INestApplication } from '@nestjs/common';
import { type NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

export const API_PREFIX = 'api/v1';

/** Applies cross-cutting HTTP configuration. Shared by `main.ts` and the e2e tests. */
export function configureApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);
  const express = app as NestExpressApplication;

  express.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(cookieParser());
  // Only the configured client origin may call the API with credentials (cookies).
  app.enableCors({
    origin: new URL(env.APP_ORIGIN).origin,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    maxAge: 600,
  });
  app.setGlobalPrefix(API_PREFIX);
  app.enableShutdownHooks();

  if (env.API_DOCS_ENABLED) {
    const config = new DocumentBuilder()
      .setTitle('MyFiSo API')
      .setDescription('MyFiSo REST API')
      .setVersion('0.1.0')
      .addBearerAuth()
      .addCookieAuth('__Host-myfiso_session')
      .build();
    SwaggerModule.setup(`${API_PREFIX}/docs`, app, () => SwaggerModule.createDocument(app, config));
  }
}
