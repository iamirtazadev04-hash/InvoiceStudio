import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app-setup';
import type { INestApplication } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'http';

let appInstance: INestApplication | undefined;

export async function getApp(): Promise<INestApplication> {
  if (!appInstance) {
    appInstance = await NestFactory.create(AppModule, { bufferLogs: true });
    configureApp(appInstance);
    await appInstance.init();
  }
  return appInstance;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const app = await getApp();
    const expressInstance = app.getHttpAdapter().getInstance();
    return expressInstance(req, res);
  } catch (err: any) {
    console.error('Nest Serverless Handler Error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'NestJS Bootstrap Error',
        message: err?.message || String(err),
        stack: err?.stack,
      }),
    );
  }
}

// Ensure both CJS default and module.exports point to handler
module.exports = handler;
module.exports.default = handler;
module.exports.getApp = getApp;

async function bootstrap(): Promise<void> {
  if (process.env.VERCEL || process.env.NOW_REGION) {
    return;
  }
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = configureApp(app);
  await app.listen(config.port);
}

if (!process.env.VERCEL && !process.env.NOW_REGION) {
  void bootstrap();
}
