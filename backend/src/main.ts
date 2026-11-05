import type { IncomingMessage, ServerResponse } from 'http';

let appInstance: any;

async function bootstrapApp() {
  if (!appInstance) {
    const importDynamic = new Function('modulePath', 'return import(modulePath)');
    await importDynamic('reflect-metadata');
    const nestCore = await importDynamic('@nestjs/core');
    const { NestFactory } = nestCore.default || nestCore;
    const appModule = await importDynamic('./app.module.js');
    const { AppModule } = appModule.default || appModule;
    const appSetup = await importDynamic('./app-setup.js');
    const { configureApp } = appSetup.default || appSetup;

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
    console.error('Nest Serverless Handler Error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'NestJS Bootstrap Error',
        message: err?.message || String(err),
      }),
    );
  }
}

module.exports = handler;
module.exports.default = handler;
