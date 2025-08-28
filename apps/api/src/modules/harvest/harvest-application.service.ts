import { Injectable } from '@nestjs/common';
import { CommandBus, QueryBus, EventBus } from '@nestjs/cqrs';
import { CacheCoreService } from '../core/cache/cache-core.service';
import { CreateHarvestCommand } from './commands/create-harvest.command';
import { ApproveHarvestCommand, RejectHarvestCommand } from './commands/approve-harvest.command';
import { GetPendingApprovalsQuery } from './queries/get-pending-approvals.query';
import { GetHarvestDetailsQuery } from './queries/get-harvest-details.query';

@Injectable()
export class HarvestApplicationService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly eventBus: EventBus,
    private readonly cacheService: CacheCoreService
  ) {}

  /**
   * Create new harvest with caching strategy
   */
  async createHarvest(command: CreateHarvestCommand): Promise<{ harvestId: string; panenNumber: string }> {
    const result = await this.commandBus.execute(command);

    // Clear related cache entries
    await this.cacheService.clearByTags([
      `mandor:${command.mandorId}`,
      `block:${command.blockId}`,
      'pending_approvals'
    ]);

    return result;
  }

  /**
   * Approve harvest with cache invalidation
   */
  async approveHarvest(command: ApproveHarvestCommand): Promise<{ success: boolean; harvestId: string }> {
    const result = await this.commandBus.execute(command);

    // Clear related cache entries
    await this.cacheService.clearByTags([
      `harvest:${command.harvestId}`,
      `asisten:${command.asistenId}`,
      'pending_approvals',
      'approved_harvests'
    ]);

    return result;
  }

  /**
   * Reject harvest with cache invalidation
   */
  async rejectHarvest(command: RejectHarvestCommand): Promise<{ success: boolean; harvestId: string }> {
    const result = await this.commandBus.execute(command);

    // Clear related cache entries
    await this.cacheService.clearByTags([
      `harvest:${command.harvestId}`,
      `asisten:${command.asistenId}`,
      'pending_approvals',
      'rejected_harvests'
    ]);

    return result;
  }

  /**
   * Get pending approvals with caching
   */
  async getPendingApprovals(query: GetPendingApprovalsQuery) {
    return this.cacheService.getWithCache(
      `pending_approvals_${query.asistenId}`,
      () => this.queryBus.execute(query),
      {
        ttl: 300, // 5 minutes cache
        tags: ['pending_approvals', `asisten:${query.asistenId}`]
      }
    );
  }

  /**
   * Get harvest details with caching
   */
  async getHarvestDetails(query: GetHarvestDetailsQuery) {
    return this.cacheService.getWithCache(
      `harvest_details_${query.harvestId}`,
      () => this.queryBus.execute(query),
      {
        ttl: 1800, // 30 minutes cache
        tags: [`harvest:${query.harvestId}`]
      }
    );
  }
}