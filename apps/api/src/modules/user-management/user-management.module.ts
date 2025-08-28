import { Module } from '@nestjs/common';
import { UserManagementController } from './user-management.controller';
import { UserManagementService } from './user-management.service';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Module({
  imports: [AuthModule],
  controllers: [UserManagementController],
  providers: [UserManagementService, PrismaService],
  exports: [UserManagementService],
})
export class UserManagementModule {}