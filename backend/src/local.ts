import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app-setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const { bindHost } = configureApp(app);
  const port = process.env.PORT ?? 3000;
  await (bindHost ? app.listen(port, bindHost) : app.listen(port));
}
bootstrap();