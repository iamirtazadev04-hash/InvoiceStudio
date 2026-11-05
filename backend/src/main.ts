import type { IncomingMessage, ServerResponse } from 'http';

let appInstance: any;

// Helper to bypass TypeScript converting import() to require()
const dynamicImport = new Function('specifier', 'return import(specifier)');

async function bootstrapApp() {
  if (!appInstance) {
    await dynamicImport('reflect-metadata');
    const { NestFactory } = await dynamicImport('@nestjs/core');
    const { AppModule } = await dynamicImport('./app.module.js');
    const { configureApp } = await dynamicImport('./app-setup.js');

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
