import { Module } from '@nestjs/common';
import { EstateController } from './estate.controller';
import { EstateService } from './estate.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { CoreModule } from '../core/core.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [CoreModule, AuthModule],
  controllers: [EstateController],
  providers: [EstateService, PrismaService],
  exports: [EstateService],
})
export class EstateModule {}