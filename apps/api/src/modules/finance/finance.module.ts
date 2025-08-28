import { Module } from '@nestjs/common';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { CompanyResolver } from '../../utils/company-resolver';
import { ApiKeyService } from '../api-key/api-key.service';
import { SecurityEventService } from '../auth/services/security-event.service';

@Module({
  controllers: [FinanceController],
  providers: [FinanceService, PrismaService, CompanyResolver, ApiKeyService, SecurityEventService],
  exports: [FinanceService],
})
export class FinanceModule {}