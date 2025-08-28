import { Module, Global } from '@nestjs/common';
import { CacheCoreService } from './cache-core.service';

@Global()
@Module({
  providers: [CacheCoreService],
  exports: [CacheCoreService],
})
export class CacheCoreModule {}