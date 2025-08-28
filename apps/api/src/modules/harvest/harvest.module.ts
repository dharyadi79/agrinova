import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';

// Command Handlers
import { CreateHarvestHandler } from './handlers/create-harvest.handler';
import { ApproveHarvestHandler, RejectHarvestHandler } from './handlers/approve-harvest.handler';

// Query Handlers
import { GetPendingApprovalsHandler } from './handlers/get-pending-approvals.handler';

// Event Handlers
import { 
  HarvestCreatedEventHandler,
  HarvestApprovedEventHandler,
  HarvestRejectedEventHandler 
} from '../notification/notification-core.service';

// Controllers
import { HarvestController } from './harvest.controller';

// Services
import { HarvestApplicationService } from './harvest-application.service';

// Modules
import { NotificationModule } from '../notification/notification.module';
import { AuthModule } from '../auth/auth.module';

const CommandHandlers = [
  CreateHarvestHandler,
  ApproveHarvestHandler,
  RejectHarvestHandler,
];

const QueryHandlers = [
  GetPendingApprovalsHandler,
];

const EventHandlers = [
  HarvestCreatedEventHandler,
  HarvestApprovedEventHandler,
  HarvestRejectedEventHandler,
];

@Module({
  imports: [CqrsModule, NotificationModule, AuthModule],
  controllers: [HarvestController],
  providers: [
    HarvestApplicationService,
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
  ],
  exports: [HarvestApplicationService],
})
export class HarvestModule {}