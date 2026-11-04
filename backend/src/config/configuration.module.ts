import { Global, Module } from '@nestjs/common';
import { AppConfig } from './configuration';

@Global()
@Module({
  providers: [AppConfig],
  exports: [AppConfig],
})
export class ConfigurationModule {}
