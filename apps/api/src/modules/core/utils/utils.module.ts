import { Module, Global } from '@nestjs/common';
import { InflightService } from './inflight.service';

@Global()
@Module({
  providers: [InflightService],
  exports: [InflightService],
})
export class UtilsModule {}

// Export decorators and service for easy import
export * from './inflight.decorator';
export * from './inflight.service';