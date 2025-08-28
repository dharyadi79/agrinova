import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { ApproveHarvestCommand, RejectHarvestCommand } from '../commands/approve-harvest.command';
import { UnitOfWork } from '../../core/database/unit-of-work.service';
import { LoggingCoreService } from '../../core/logging/logging-core.service';
import { HarvestApprovedEvent, HarvestRejectedEvent } from '../events/harvest-approved.event';
import { PanenStatus } from '@prisma/client';

@Injectable()
@CommandHandler(ApproveHarvestCommand)
export class ApproveHarvestHandler implements ICommandHandler<ApproveHarvestCommand> {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly loggingService: LoggingCoreService,
    private readonly eventBus: EventBus
  ) {}

  async execute(command: ApproveHarvestCommand): Promise<{ success: boolean; harvestId: string }> {
    const { harvestId, asistenId, approvalNotes, adjustments, clientTimestamp } = command;

    return await this.unitOfWork.transaction(async (tx) => {
      // Get harvest with all related data
      const harvest = await tx.panen.findUnique({
        where: { id: harvestId },
        include: {
          block: {
            include: {
              divisi: {
                include: {
                  divisiAssignments: {
                    where: {
                      userId: asistenId,
                      isActive: true
                    }
                  },
                  estate: {
                    include: {
                      company: true
                    }
                  }
                }
              }
            }
          },
          mandor: true,
          tbsRecords: {
            include: {
              recordedBy: true
            }
          }
        }
      });

      if (!harvest) {
        throw new NotFoundException('Harvest not found');
      }

      if (harvest.status !== PanenStatus.PENDING) {
        throw new BadRequestException(`Harvest is already ${harvest.status.toLowerCase()}`);
      }

      // Verify asisten has permission to approve this harvest
      const hasPermission = harvest.block.divisi.divisiAssignments.length > 0;
      if (!hasPermission) {
        throw new BadRequestException('Asisten does not have permission to approve this harvest');
      }

      // Apply adjustments if provided
      let finalTotalTbs = harvest.totalTBS;
      let finalTotalWeight = harvest.totalWeight;
      
      if (adjustments) {
        finalTotalTbs = adjustments.tbsCount ?? harvest.totalTBS;
        finalTotalWeight = adjustments.tbsWeight ? new Decimal(adjustments.tbsWeight) : harvest.totalWeight;
      }

      // Update harvest status
      const updatedHarvest = await tx.panen.update({
        where: { id: harvestId },
        data: {
          status: PanenStatus.APPROVED,
          approvedBy: { connect: { id: asistenId } },
          approvalDate: new Date(),
          approvalNotes,
          totalTBS: finalTotalTbs,
          totalWeight: finalTotalWeight,
          adjustmentReason: adjustments?.reason,
          updatedAt: new Date(),
          version: { increment: 1 }
        }
      });

      // Approval record is stored in the panen table itself with status and approvedBy fields

      // Log the action
      await this.loggingService.auditLog({
        level: 'info',
        action: 'APPROVE_HARVEST',
        entityType: 'Panen',
        entityId: harvestId,
        userId: asistenId,
        message: `Approved harvest ${harvest.panenNumber}`,
        oldValues: {
          status: harvest.status,
          totalTBS: harvest.totalTBS,
          totalWeight: harvest.totalWeight
        },
        newValues: {
          status: PanenStatus.APPROVED,
          totalTBS: finalTotalTbs,
          totalWeight: finalTotalWeight,
          approvalNotes,
          adjustments
        }
      });

      // Emit domain event
      const approvedEvent = new HarvestApprovedEvent(
        harvestId,
        harvest.panenNumber,
        harvest.mandorId,
        asistenId,
        harvest.block.divisi.estate.companyId,
        approvalNotes,
        adjustments,
        new Date()
      );

      await this.eventBus.publish(approvedEvent);

      return {
        success: true,
        harvestId
      };
    });
  }
}

@Injectable()
@CommandHandler(RejectHarvestCommand)
export class RejectHarvestHandler implements ICommandHandler<RejectHarvestCommand> {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly loggingService: LoggingCoreService,
    private readonly eventBus: EventBus
  ) {}

  async execute(command: RejectHarvestCommand): Promise<{ success: boolean; harvestId: string }> {
    const { harvestId, asistenId, rejectionReason, requiredCorrections, clientTimestamp } = command;

    return await this.unitOfWork.transaction(async (tx) => {
      // Get harvest with all related data
      const harvest = await tx.panen.findUnique({
        where: { id: harvestId },
        include: {
          block: {
            include: {
              divisi: {
                include: {
                  divisiAssignments: {
                    where: {
                      userId: asistenId,
                      isActive: true
                    }
                  },
                  estate: {
                    include: {
                      company: true
                    }
                  }
                }
              }
            }
          },
          mandor: true
        }
      });

      if (!harvest) {
        throw new NotFoundException('Harvest not found');
      }

      if (harvest.status !== PanenStatus.PENDING) {
        throw new BadRequestException(`Harvest is already ${harvest.status.toLowerCase()}`);
      }

      // Verify asisten has permission
      const hasPermission = harvest.block.divisi.divisiAssignments.length > 0;
      if (!hasPermission) {
        throw new BadRequestException('Asisten does not have permission to reject this harvest');
      }

      // Update harvest status
      await tx.panen.update({
        where: { id: harvestId },
        data: {
          status: PanenStatus.REJECTED,
          approvedBy: { connect: { id: asistenId } },
          approvalDate: new Date(),
          rejectionReason,
          requiredCorrections: requiredCorrections ? JSON.stringify(requiredCorrections) : null,
          updatedAt: new Date(),
          version: { increment: 1 }
        }
      });

      // Rejection record is stored in the panen table itself with status and rejectionReason fields

      // Log the action
      await this.loggingService.auditLog({
        level: 'info',
        action: 'REJECT_HARVEST',
        entityType: 'Panen',
        entityId: harvestId,
        userId: asistenId,
        message: `Rejected harvest ${harvest.panenNumber}`,
        oldValues: {
          status: harvest.status
        },
        newValues: {
          status: PanenStatus.REJECTED,
          rejectionReason,
          requiredCorrections
        }
      });

      // Emit domain event
      const rejectedEvent = new HarvestRejectedEvent(
        harvestId,
        harvest.panenNumber,
        harvest.mandorId,
        asistenId,
        harvest.block.divisi.estate.companyId,
        rejectionReason,
        requiredCorrections,
        new Date()
      );

      await this.eventBus.publish(rejectedEvent);

      return {
        success: true,
        harvestId
      };
    });
  }
}