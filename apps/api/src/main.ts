import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

import { AppModule } from './app.module';
import type { Env } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const logger = new Logger('Bootstrap');

  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  // Security headers. Swagger UI needs inline scripts/styles, so only /api/docs gets a relaxed CSP.
  const defaultHelmet = helmet();
  const docsHelmet = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
      },
    },
  });
  app.use((req: Request, res: Response, next: NextFunction) =>
    req.path.startsWith('/api/docs') ? docsHelmet(req, res, next) : defaultHelmet(req, res, next),
  );

  // CORS allow-list from env. Native mobile clients do not send an Origin header and are unaffected.
  const origins = config
    .get('CORS_ORIGINS', { infer: true })
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  if (config.get('NODE_ENV', { infer: true }) === 'development') {
    for (const devOrigin of ['http://localhost:8081', 'http://127.0.0.1:8081']) {
      if (!origins.includes(devOrigin)) {
        origins.push(devOrigin);
      }
    }
  }
  app.enableCors({
    origin: origins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });

  const nodeEnv = config.get('NODE_ENV', { infer: true });
  if (nodeEnv !== 'production') {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('REC Student Wellness API')
        .setDescription('REC Student Wellness REST API')
        .setVersion('0.1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  logger.log(
    nodeEnv !== 'production'
      ? `API listening on http://localhost:${port}/api/v1 (docs: /api/docs)`
      : `API listening on http://localhost:${port}/api/v1`,
  );
}

void bootstrap();
