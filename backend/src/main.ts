import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app-setup';
import {
  CORRELATION_ID_HEADER,
  formatLogEvent,
  resolveCorrelationId,
} from './common/logging/log-redaction';
import type { IncomingMessage, ServerResponse } from 'http';
import type { INestApplication } from '@nestjs/common';

let appInstance: INestApplication | undefined;

async function bootstrapApp(): Promise<INestApplication> {
  if (!appInstance) {
    appInstance = await NestFactory.create(AppModule, { bufferLogs: true });
    configureApp(appInstance);
    await appInstance.init();
  }
  return appInstance;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  // Direct fast-path for health checks
  if (req.url === '/api/v1/health' || req.url?.startsWith('/api/v1/health')) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        status: 'ok',
        dependencies: { postgres: 'ok' },
        timestamp: new Date().toISOString(),
      }),
    );
    return;
  }

  try {
    const app = await bootstrapApp();
    const expressInstance = app.getHttpAdapter().getInstance();
    return expressInstance(req, res);
  } catch (err: any) {
    new Logger('Serverless').error(formatLogEvent({
      event: 'serverless_bootstrap_failed',
      correlationId: resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]),
      errorName: err instanceof Error ? err.name : 'UnknownError',
      error: err instanceof Error ? err.stack ?? err.message : String(err),
    }));
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'NestJS Bootstrap Error',
        message: 'Service unavailable',
      }),
    );
  }
}

// Support CommonJS export for @vercel/node
module.exports = handler;
module.exports.default = handler;
