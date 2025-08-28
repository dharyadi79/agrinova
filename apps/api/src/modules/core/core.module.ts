import { Module, Global } from '@nestjs/common';
import { DatabaseCoreModule } from './database/database-core.module';
import { CacheCoreModule } from './cache/cache-core.module';
import { LoggingCoreModule } from './logging/logging-core.module';
import { UtilsModule } from './utils/utils.module';

@Global()
@Module({
  imports: [
    DatabaseCoreModule,
    CacheCoreModule,
    LoggingCoreModule,
    UtilsModule,
  ],
  exports: [
    DatabaseCoreModule,
    CacheCoreModule,
    LoggingCoreModule,
    UtilsModule,
  ],
})
export class CoreModule {}