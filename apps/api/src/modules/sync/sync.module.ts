import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { SyncService } from './sync.service';
// import { SyncController } from './sync.controller'; // TODO: Create sync controller
import { ConflictResolver } from '../../utils/conflict-resolver';

@Module({
  imports: [CqrsModule],
  controllers: [], // [SyncController], // TODO: Add when controller is created
  providers: [
    SyncService,
    ConflictResolver,
  ],
  exports: [SyncService, ConflictResolver],
})
export class SyncModule {}