import { Module } from '@nestjs/common';
import { HrisController } from './hris.controller';
import { HrisService } from './hris.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { CompanyResolver } from '../../utils/company-resolver';
import { ApiKeyService } from '../api-key/api-key.service';
import { SecurityEventService } from '../auth/services/security-event.service';

@Module({
  controllers: [HrisController],
  providers: [HrisService, PrismaService, CompanyResolver, ApiKeyService, SecurityEventService],
  exports: [HrisService],
})
export class HrisModule {}