import { Module, Global } from '@nestjs/common';
import { LoggingCoreService } from './logging-core.service';

@Global()
@Module({
  imports: [],
  providers: [LoggingCoreService],
  exports: [LoggingCoreService],
})
export class LoggingCoreModule {}