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
  const app = await getApp();
  const expressInstance = app.getHttpAdapter().getInstance();
  expressInstance(req, res);
}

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
