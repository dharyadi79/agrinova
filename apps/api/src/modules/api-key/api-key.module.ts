import { Module } from '@nestjs/common';
import { ApiKeyService } from './api-key.service';
import { ApiKeyController } from './api-key.controller';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { CompanyResolver } from '../../utils/company-resolver';
import { SecurityEventService } from '../auth/services/security-event.service';

@Module({
  controllers: [ApiKeyController],
  providers: [ApiKeyService, PrismaService, CompanyResolver, SecurityEventService],
  exports: [ApiKeyService],
})
export class ApiKeyModule {}