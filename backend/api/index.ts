import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app-setup';
import type { IncomingMessage, ServerResponse } from 'http';

// Cache the app instance across warm invocations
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
  const app = await getApp();
  const expressInstance = app.getHttpAdapter().getInstance();
  expressInstance(req, res);
}
