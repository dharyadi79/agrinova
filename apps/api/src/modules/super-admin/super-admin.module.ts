import { Module } from '@nestjs/common';
import { SuperAdminController } from './super-admin.controller';
import { SuperAdminService } from './super-admin.service';

// Import required modules
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    AuthModule,     // For guards and decorators
  ],
  controllers: [SuperAdminController],
  providers: [SuperAdminService],
  exports: [SuperAdminService], // Export in case other modules need it
})
export class SuperAdminModule {}