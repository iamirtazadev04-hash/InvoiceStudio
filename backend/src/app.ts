import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app-setup';
import { formatLogEvent } from './common/logging/log-redaction';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const { bindHost } = configureApp(app);
  const port = process.env.PORT ?? 4000;
  await (bindHost ? app.listen(port, bindHost) : app.listen(port));
  new Logger('Bootstrap').log(formatLogEvent({ event: 'server_started', port }));
}

void bootstrap();
