import { type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

export const API_PREFIX = 'api/v1';

/** Applies cross-cutting HTTP configuration. Shared by `main.ts` and the e2e tests. */
export function configureApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);

  app.use(helmet());
  app.setGlobalPrefix(API_PREFIX);
  app.enableShutdownHooks();

  if (env.API_DOCS_ENABLED) {
    const config = new DocumentBuilder()
      .setTitle('MyFiSo API')
      .setDescription('MyFiSo REST API')
      .setVersion('0.0.1')
      .build();
    SwaggerModule.setup(`${API_PREFIX}/docs`, app, () => SwaggerModule.createDocument(app, config));
  }
}
