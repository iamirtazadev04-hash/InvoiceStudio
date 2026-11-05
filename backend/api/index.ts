import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app-setup';
import type { IncomingMessage, ServerResponse } from 'http';

let nestApp: any;

async function getApp() {
  if (!nestApp) {
    nestApp = await NestFactory.create(AppModule, { bufferLogs: true });
    configureApp(nestApp);
    await nestApp.init();
  }
  return nestApp;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = await getApp();
    const expressInstance = app.getHttpAdapter().getInstance();
    return expressInstance(req, res);
  } catch (error: any) {
    console.error('SERVERLESS_BOOT_ERROR:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'NestJS Bootstrap Error',
        message: error?.message || String(error),
        stack: error?.stack,
      }),
    );
  }
}
