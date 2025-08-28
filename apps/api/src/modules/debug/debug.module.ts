import { Module } from '@nestjs/common';
import { DebugController } from './debug.controller';
import { EnvironmentLoggerService } from '../../config/environment-logger.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [DebugController],
  providers: [EnvironmentLoggerService],
  exports: [EnvironmentLoggerService],
})
export class DebugModule {}