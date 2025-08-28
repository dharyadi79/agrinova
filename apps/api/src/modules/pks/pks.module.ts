import { Module } from '@nestjs/common';
import { PksController } from './pks.controller';
import { PksService } from './pks.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { CompanyResolver } from '../../utils/company-resolver';
import { ApiKeyService } from '../api-key/api-key.service';
import { SecurityEventService } from '../auth/services/security-event.service';

@Module({
  controllers: [PksController],
  providers: [PksService, PrismaService, CompanyResolver, ApiKeyService, SecurityEventService],
  exports: [PksService],
})
export class PksModule {}