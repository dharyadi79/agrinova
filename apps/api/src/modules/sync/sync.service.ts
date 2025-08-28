import { Injectable, Logger } from '@nestjs/common';
import { UnitOfWork } from '../core/database/unit-of-work.service';
import { LoggingCoreService } from '../core/logging/logging-core.service';
import { ConflictResolver, ConflictResolutionError } from '../../utils/conflict-resolver';
import { 
  SyncStatus, 
  ConflictResolutionStrategy, 
  SyncOperationType, 
  SyncMetadata,
  SYNC_BATCH_SIZE,
  MAX_RETRY_ATTEMPTS 
} from '../../types/sync-constants';
import { BaseEntity } from '../../types/base-entity.interface';
import { EventBus } from '@nestjs/cqrs';
import { SyncCompletedEvent, SyncFailedEvent, ConflictDetectedEvent } from './events/sync.events';

export interface SyncOperation {
  id: string;
  entityType: string;
  entityId: string;
  operation: SyncOperationType;
  localData: any;
  clientTimestamp: Date;
  deviceId: string;
  userId: string;
  retryCount?: number;
}

export interface SyncResult {
  success: boolean;
  processedCount: number;
  successCount: number;
  failureCount: number;
  conflictCount: number;
  conflicts: ConflictRecord[];
  errors: string[];
}

interface ConflictRecord {
  entityType: string;
  entityId: string;
  conflictFields: string[];
  localData: any;
  serverData: any;
  strategy: ConflictResolutionStrategy;
}

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly loggingService: LoggingCoreService,
    private readonly conflictResolver: ConflictResolver,
    private readonly eventBus: EventBus
  ) {}

  /**
   * Process sync operations from mobile clients
   */
  async processSyncOperations(
    operations: SyncOperation[],
    userId: string,
    deviceId: string
  ): Promise<SyncResult> {
    const result: SyncResult = {
      success: true,
      processedCount: 0,
      successCount: 0,
      failureCount: 0,
      conflictCount: 0,
      conflicts: [],
      errors: []
    };

    // Process operations in batches
    for (let i = 0; i < operations.length; i += SYNC_BATCH_SIZE) {
      const batch = operations.slice(i, i + SYNC_BATCH_SIZE);
      
      try {
        const batchResult = await this.processSyncBatch(batch, userId, deviceId);
        
        result.processedCount += batchResult.processedCount;
        result.successCount += batchResult.successCount;
        result.failureCount += batchResult.failureCount;
        result.conflictCount += batchResult.conflictCount;
        result.conflicts.push(...batchResult.conflicts);
        result.errors.push(...batchResult.errors);
      } catch (error) {
        this.logger.error(`Batch processing failed:`, error);
        result.failureCount += batch.length;
        result.errors.push(`Batch processing error: ${error.message}`);
        result.success = false;
      }
    }

    // Log sync completion
    await this.loggingService.auditLog({
      level: 'info',
      action: 'SYNC_COMPLETED',
      entityType: 'Sync',
      entityId: `${userId}:${deviceId}`,
      userId,
      message: `Sync completed: ${result.successCount}/${result.processedCount} operations`,
      newValues: {
        processedCount: result.processedCount,
        successCount: result.successCount,
        failureCount: result.failureCount,
        conflictCount: result.conflictCount
      }
    });

    // Emit events
    if (result.success) {
      await this.eventBus.publish(new SyncCompletedEvent(userId, deviceId, result));
    } else {
      await this.eventBus.publish(new SyncFailedEvent(userId, deviceId, result.errors));
    }

    if (result.conflictCount > 0) {
      await this.eventBus.publish(new ConflictDetectedEvent(userId, deviceId, result.conflicts));
    }

    return result;
  }

  /**
   * Process a batch of sync operations within a transaction
   */
  private async processSyncBatch(
    operations: SyncOperation[],
    userId: string,
    deviceId: string
  ): Promise<SyncResult> {
    const result: SyncResult = {
      success: true,
      processedCount: 0,
      successCount: 0,
      failureCount: 0,
      conflictCount: 0,
      conflicts: [],
      errors: []
    };

    return await this.unitOfWork.transaction(async (tx) => {
      for (const operation of operations) {
        result.processedCount++;

        try {
          await this.processSingleOperation(operation, tx);
          result.successCount++;
        } catch (error) {
          if (error instanceof ConflictResolutionError) {
            result.conflictCount++;
            result.conflicts.push({
              entityType: operation.entityType,
              entityId: operation.entityId,
              conflictFields: error.conflictFields,
              localData: error.localData,
              serverData: error.serverData,
              strategy: ConflictResolutionStrategy.MANUAL_RESOLUTION
            });
          } else {
            result.failureCount++;
            result.errors.push(`${operation.entityType}:${operation.entityId} - ${error.message}`);
            this.logger.error(`Operation failed:`, {
              operation,
              error: error.message
            });
          }
        }
      }

      return result;
    });
  }

  /**
   * Process a single sync operation
   */
  private async processSingleOperation(
    operation: SyncOperation,
    tx: any
  ): Promise<void> {
    const { entityType, entityId, operation: opType, localData } = operation;

    switch (entityType.toLowerCase()) {
      case 'panen':
        await this.syncPanenData(opType, entityId, localData, tx);
        break;
      case 'tbs':
        await this.syncTbsData(opType, entityId, localData, tx);
        break;
      case 'gatecheck':
        await this.syncGateCheckData(opType, entityId, localData, tx);
        break;
      default:
        throw new Error(`Unsupported entity type: ${entityType}`);
    }
  }

  /**
   * Sync harvest (panen) data with conflict resolution
   */
  private async syncPanenData(
    operation: SyncOperationType,
    entityId: string,
    localData: any,
    tx: any
  ): Promise<void> {
    switch (operation) {
      case SyncOperationType.CREATE:
        // Check if record already exists (duplicate prevention)
        const existing = await tx.panen.findUnique({ where: { id: entityId } });
        if (existing) {
          throw new Error('Record already exists');
        }

        await tx.panen.create({
          data: {
            ...localData,
            syncStatus: SyncStatus.SYNCED,
            syncedAt: new Date()
          }
        });
        break;

      case SyncOperationType.UPDATE:
        const serverData = await tx.panen.findUnique({ where: { id: entityId } });
        if (!serverData) {
          throw new Error('Record not found for update');
        }

        // Resolve conflicts
        const resolved = await this.conflictResolver.resolve(
          localData,
          serverData,
          this.getConflictStrategy(localData, serverData),
          { userId: localData.mandorId }
        );

        await tx.panen.update({
          where: { id: entityId },
          data: {
            ...resolved,
            syncStatus: SyncStatus.SYNCED,
            syncedAt: new Date()
          }
        });
        break;

      case SyncOperationType.DELETE:
        await tx.panen.update({
          where: { id: entityId },
          data: {
            deletedAt: new Date(),
            syncStatus: SyncStatus.SYNCED,
            syncedAt: new Date()
          }
        });
        break;
    }
  }

  /**
   * Sync TBS data
   */
  private async syncTbsData(
    operation: SyncOperationType,
    entityId: string,
    localData: any,
    tx: any
  ): Promise<void> {
    switch (operation) {
      case SyncOperationType.CREATE:
        await tx.tbs.create({
          data: {
            ...localData,
            syncStatus: SyncStatus.SYNCED,
            syncedAt: new Date()
          }
        });
        break;

      case SyncOperationType.UPDATE:
        const serverData = await tx.tbs.findUnique({ where: { id: entityId } });
        if (!serverData) {
          throw new Error('TBS record not found for update');
        }

        const resolved = await this.conflictResolver.resolve(
          localData,
          serverData,
          ConflictResolutionStrategy.FIELD_LEVEL_MERGE
        );

        await tx.tbs.update({
          where: { id: entityId },
          data: {
            ...resolved,
            syncStatus: SyncStatus.SYNCED,
            syncedAt: new Date()
          }
        });
        break;

      case SyncOperationType.DELETE:
        await tx.tbs.delete({ where: { id: entityId } });
        break;
    }
  }

  /**
   * Sync gate check data
   */
  private async syncGateCheckData(
    operation: SyncOperationType,
    entityId: string,
    localData: any,
    tx: any
  ): Promise<void> {
    switch (operation) {
      case SyncOperationType.CREATE:
        await tx.gateCheck.create({
          data: {
            ...localData,
            syncStatus: SyncStatus.SYNCED,
            syncedAt: new Date()
          }
        });
        break;

      case SyncOperationType.UPDATE:
        const serverData = await tx.gateCheck.findUnique({ where: { id: entityId } });
        if (!serverData) {
          throw new Error('Gate check record not found for update');
        }

        const resolved = await this.conflictResolver.resolve(
          localData,
          serverData,
          ConflictResolutionStrategy.LAST_WRITE_WINS
        );

        await tx.gateCheck.update({
          where: { id: entityId },
          data: {
            ...resolved,
            syncStatus: SyncStatus.SYNCED,
            syncedAt: new Date()
          }
        });
        break;

      case SyncOperationType.DELETE:
        await tx.gateCheck.update({
          where: { id: entityId },
          data: {
            deletedAt: new Date(),
            syncStatus: SyncStatus.SYNCED,
            syncedAt: new Date()
          }
        });
        break;
    }
  }

  /**
   * Determine conflict resolution strategy based on data type and context
   */
  private getConflictStrategy(localData: any, serverData: any): ConflictResolutionStrategy {
    // For harvest data that's already approved, prefer server data
    if (serverData.status === 'APPROVED' && localData.status === 'PENDING') {
      return ConflictResolutionStrategy.SERVER_WINS;
    }

    // For pending harvest data, use field-level merge
    if (serverData.status === 'PENDING') {
      return ConflictResolutionStrategy.FIELD_LEVEL_MERGE;
    }

    // Default to last write wins
    return ConflictResolutionStrategy.LAST_WRITE_WINS;
  }

  /**
   * Get delta changes for incremental sync
   */
  async getDeltaChanges(
    userId: string,
    lastSyncTimestamp: Date,
    entityTypes: string[] = ['panen', 'tbs', 'gatecheck']
  ): Promise<{
    creates: any[];
    updates: any[];
    deletes: any[];
  }> {
    const result = {
      creates: [],
      updates: [],
      deletes: []
    };

    return await this.unitOfWork.transaction(async (tx) => {
      for (const entityType of entityTypes) {
        const changes = await this.getEntityChanges(
          tx,
          entityType,
          userId,
          lastSyncTimestamp
        );

        result.creates.push(...changes.creates);
        result.updates.push(...changes.updates);
        result.deletes.push(...changes.deletes);
      }

      return result;
    });
  }

  /**
   * Get changes for a specific entity type
   */
  private async getEntityChanges(
    tx: any,
    entityType: string,
    userId: string,
    lastSyncTimestamp: Date
  ) {
    const table = tx[entityType];
    const userFilter = this.buildUserAccessFilter(entityType, userId);

    const [creates, updates, deletes] = await Promise.all([
      // New records
      table.findMany({
        where: {
          ...userFilter,
          createdAt: { gt: lastSyncTimestamp },
          deletedAt: null
        }
      }),
      // Updated records
      table.findMany({
        where: {
          ...userFilter,
          updatedAt: { gt: lastSyncTimestamp },
          createdAt: { lte: lastSyncTimestamp },
          deletedAt: null
        }
      }),
      // Deleted records
      table.findMany({
        where: {
          ...userFilter,
          deletedAt: { gt: lastSyncTimestamp }
        }
      })
    ]);

    return { creates, updates, deletes };
  }

  /**
   * Build access filter based on user role and entity type
   */
  private buildUserAccessFilter(entityType: string, userId: string): any {
    // This would be implemented based on user role and permissions
    // For now, return basic filter
    return {
      OR: [
        { mandorId: userId },
        { asistenId: userId },
        { createdBy: userId }
      ]
    };
  }
}