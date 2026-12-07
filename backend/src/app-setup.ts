import {
  INestApplication,
  BadRequestException,
  Logger,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { createOriginCsrfMiddleware } from './common/middleware/origin-csrf.middleware';
import {
  CORRELATION_ID_HEADER,
  formatLogEvent,
  resolveCorrelationId,
  sanitizeUrlPath,
} from './common/logging/log-redaction';
import { AppConfig } from './config/configuration';

export const REQUEST_BODY_LIMIT = '1mb';

function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
  result: Record<string, string> = {},
): Record<string, string> {
  for (const error of errors) {
    const path = parent ? `${parent}.${error.property}` : error.property;
    const messages = Object.values(error.constraints ?? {});
    const firstMessage = messages[0];
    if (firstMessage) result[path] = firstMessage;
    if (error.children?.length) flattenValidationErrors(error.children, path, result);
  }
  return result;
}

export function configureApp(app: INestApplication): AppConfig {
  const config = app.get(AppConfig);
  const httpLogger = new Logger('HTTP');

  app.useLogger(new Logger('Invoice XD'));
  app.enableShutdownHooks();
  const httpInstance = app.getHttpAdapter()?.getInstance?.();
  if (httpInstance && typeof httpInstance.set === 'function') {
    httpInstance.set('trust proxy', config.trustedProxies ?? false);
  }
  app.use(helmet());
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });
  app.use(cookieParser());
  const allowedOrigins = new Set(config.corsOrigins.filter((origin) => origin !== '*'));
  app.use(createOriginCsrfMiddleware(allowedOrigins));
  app.use(express.json({ limit: REQUEST_BODY_LIMIT }));
  app.use((req: Request & { correlationId?: string }, res: Response, next: NextFunction) => {
    const correlationId = resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]);
    req.correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);

    const startedAt = Date.now();
    res.on('finish', () => {
      httpLogger.log(
        formatLogEvent({
          event: 'http_request',
          correlationId,
          method: req.method,
          path: sanitizeUrlPath(req.originalUrl || req.url),
          statusCode: res.statusCode,
          durationMs: Date.now() - startedAt,
        }),
      );
    });

    next();
  });
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-Id', 'X-CSRF-Token'],
    exposedHeaders: ['X-Correlation-Id'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      exceptionFactory: (errors) =>
        new BadRequestException({
          message: 'Please correct the highlighted invoice fields.',
          fieldErrors: flattenValidationErrors(errors),
        }),
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  if (config.enableSwagger) {
    const swagger = new DocumentBuilder()
      .setTitle('Invoice XD API')
      .setDescription('NestJS REST API for Invoice XD')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger), {
      useGlobalPrefix: true,
    });
  }

  return config;
}
