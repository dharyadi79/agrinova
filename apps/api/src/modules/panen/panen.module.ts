import { Module } from '@nestjs/common';
import { PanenController } from './panen.controller';
import { PanenService } from '../../domains/panen/usecases/panen.service';
import { PanenRepository } from '../../domains/panen/repositories/panen.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [PanenController],
  providers: [PanenService, PanenRepository],
  exports: [PanenService, PanenRepository],
})
export class PanenModule {}