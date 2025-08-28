import { Module } from '@nestjs/common';
import { NotificationCoreService } from './notification-core.service';
// import { NotificationController } from './notification.controller'; // TODO: Create notification controller

@Module({
  controllers: [], // [NotificationController], // TODO: Add when controller is created
  providers: [NotificationCoreService],
  exports: [NotificationCoreService],
})
export class NotificationModule {}