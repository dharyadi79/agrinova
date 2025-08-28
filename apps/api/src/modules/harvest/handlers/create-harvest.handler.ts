import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { CreateHarvestCommand } from '../commands/create-harvest.command';
import { UnitOfWork } from '../../core/database/unit-of-work.service';
import { LoggingCoreService } from '../../core/logging/logging-core.service';
import { HarvestCreatedEvent } from '../events/harvest-created.event';
import { PanenStatus } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
@CommandHandler(CreateHarvestCommand)
export class CreateHarvestHandler implements ICommandHandler<CreateHarvestCommand> {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly loggingService: LoggingCoreService,
    private readonly eventBus: EventBus
  ) {}

  async execute(command: CreateHarvestCommand): Promise<{ harvestId: string; panenNumber: string }> {
    const {
      blockId,
      mandorId,
      harvestDate,
      employees,
      totalTBS,
      totalWeight,
      notes,
      clientTimestamp,
      deviceId,
      coordinates
    } = command;

    return await this.unitOfWork.transaction(async (tx) => {
      // Validate block exists and mandor has access
      const block = await tx.block.findFirst({
        where: { 
          id: blockId,
          divisi: {
            divisiAssignments: {
              some: {
                userId: mandorId,
                isActive: true
              }
            }
          }
        },
        include: {
          divisi: {
            include: {
              estate: {
                include: {
                  company: true
                }
              }
            }
          }
        }
      });

      if (!block) {
        throw new NotFoundException('Block not found or mandor does not have access');
      }

      // Validate employees exist
      const employeeIds = employees.map(e => e.employeeId);
      const validEmployees = await tx.employee.findMany({
        where: {
          id: { in: employeeIds },
          isActive: true,
          companyId: block.divisi.estate.companyId
        }
      });

      if (validEmployees.length !== employeeIds.length) {
        throw new BadRequestException('One or more employees are invalid or inactive');
      }

      // Generate panen number
      const dateStr = harvestDate.toISOString().slice(0, 10).replace(/-/g, '');
      const randomSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();
      const panenNumber = `PAN-${dateStr}-${randomSuffix}`;

      // Create harvest record
      const harvest = await tx.panen.create({
        data: {
          id: uuidv4(),
          panenNumber,
          blockId,
          mandorId,
          harvestDate,
          totalTBS,
          totalWeight,
          notes,
          status: PanenStatus.PENDING,
          clientTimestamp: clientTimestamp || new Date(),
          deviceId,
          coordinates: coordinates ? JSON.stringify(coordinates) : null,
          syncStatus: 'SYNCED',
          version: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        }
      });

      // Create TBS records for each employee
      const tbsRecords = employees.map(employee => ({
        id: uuidv4(),
        panenId: harvest.id,
        blockId: blockId,
        recordedById: employee.employeeId,
        weight: employee.tbsWeight,
        ripeness: 'MATANG' as const, // Default ripeness
        quality: 'GOOD' as const,
        brondolan: 0,
        syncStatus: 'SYNCED' as const,
        version: 1,
      }));

      await tx.tBS.createMany({
        data: tbsRecords
      });

      // Log the action
      await this.loggingService.auditLog({
        level: 'info',
        action: 'CREATE_HARVEST',
        entityType: 'Panen',
        entityId: harvest.id,
        userId: mandorId,
        message: `Created harvest ${panenNumber} for block ${block.name}`,
        newValues: {
          panenNumber,
          blockId,
          totalTBS,
          totalWeight,
          employeeCount: employees.length
        }
      });

      // Emit domain event for notifications and other side effects
      const harvestCreatedEvent = new HarvestCreatedEvent(
        harvest.id,
        harvest.panenNumber,
        mandorId,
        blockId,
        block.divisi.estate.companyId,
        totalTBS,
        totalWeight,
        new Date()
      );

      await this.eventBus.publish(harvestCreatedEvent);

      return {
        harvestId: harvest.id,
        panenNumber: harvest.panenNumber
      };
    });
  }
}