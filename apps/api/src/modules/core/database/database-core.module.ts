import { Module, Global } from '@nestjs/common';
import { UnitOfWork } from './unit-of-work.service';

@Global()
@Module({
  imports: [],
  providers: [UnitOfWork],
  exports: [UnitOfWork],
})
export class DatabaseCoreModule {}