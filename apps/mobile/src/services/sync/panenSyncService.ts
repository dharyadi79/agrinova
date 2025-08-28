import { ApiService } from '../api/apiService';
import { PanenRepository } from '../storage/repositories/panenRepository';
import { StorageService } from '../storage/storageService';
import { LocalPanen, PanenSyncQueue, PanenConflict } from '../storage/models/panenModels';
import NetInfo from '@react-native-community/netinfo';
import { SyncEngine } from './syncEngine';

export class PanenSyncService {
  private static instance: PanenSyncService;
  private panenRepository: PanenRepository;
  private syncInProgress = false;
  private syncInterval?: NodeJS.Timeout;

  private constructor() {
    this.panenRepository = PanenRepository.getInstance();
  }

  static getInstance(): PanenSyncService {
    if (!PanenSyncService.instance) {
      PanenSyncService.instance = new PanenSyncService();
    }
    return PanenSyncService.instance;
  }

  async initialize(): Promise<void> {
    await this.panenRepository.initializeTables();
    this.startPeriodicSync();
  }

  private startPeriodicSync(): void {
    // Sync every 2 minutes when online
    this.syncInterval = setInterval(async () => {
      const networkState = await NetInfo.fetch();
      if (networkState.isConnected && networkState.isInternetReachable) {
        await this.syncPendingPanen();
      }
    }, 2 * 60 * 1000);
  }

  stopPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = undefined;
    }
  }

  async syncPendingPanen(): Promise<void> {
    if (this.syncInProgress) {
      console.log('Panen sync already in progress');
      return;
    }

    this.syncInProgress = true;
    console.log('Starting panen sync...');

    try {
      // Process sync queue items
      const queueItems = await this.panenRepository.getPendingSyncQueue();
      console.log(`Found ${queueItems.length} panen items to sync`);

      for (const item of queueItems) {
        await this.processSyncQueueItem(item);
      }

      // Sync status updates from server
      await this.downloadServerUpdates();

      console.log('Panen sync completed successfully');
    } catch (error) {
      console.error('Panen sync failed:', error);
    } finally {
      this.syncInProgress = false;
    }
  }

  private async processSyncQueueItem(item: PanenSyncQueue): Promise<void> {
    try {
      console.log(`Processing sync item: ${item.action} for panen ${item.panenId}`);

      // Update item status to processing
      await this.panenRepository.updateSyncQueueItem(item.id, {
        status: 'PROCESSING',
      });

      let success = false;

      switch (item.action) {
        case 'CREATE':
          success = await this.uploadNewPanen(item);
          break;
        case 'UPDATE':
          success = await this.updatePanenOnServer(item);
          break;
        case 'DELETE':
          success = await this.deletePanenOnServer(item);
          break;
      }

      if (success) {
        // Mark as completed and remove from queue
        await this.panenRepository.deleteSyncQueueItem(item.id);
        console.log(`Successfully processed sync item ${item.id}`);
      } else {
        // Mark as failed and increment retry count
        await this.panenRepository.updateSyncQueueItem(item.id, {
          status: 'FAILED',
          retryCount: item.retryCount + 1,
        });
      }
    } catch (error) {
      console.error(`Failed to process sync item ${item.id}:`, error);
      
      // Update error info
      await this.panenRepository.updateSyncQueueItem(item.id, {
        status: 'FAILED',
        retryCount: item.retryCount + 1,
        lastError: error instanceof Error ? error.message : 'Unknown error',
      });

      // If max retries reached, handle permanent failure
      if (item.retryCount + 1 >= item.maxRetries) {
        await this.handlePermanentSyncFailure(item);
      }
    }
  }

  private async uploadNewPanen(item: PanenSyncQueue): Promise<boolean> {
    try {
      const payload = JSON.parse(item.payload) as LocalPanen;
      const details = await this.panenRepository.getPanenDetails(item.panenId);

      // Transform to upload format
      const uploadData = {
        panenId: payload.id,
        blockId: payload.blockId,
        harvestDate: payload.harvestDate,
        mandorId: payload.mandorId,
        shift: payload.shift,
        notes: payload.notes,
        employees: details.map(detail => ({
          employeeId: detail.employeeId,
          employeeName: detail.employeeName,
          jenisTbs: detail.jenisTbs,
          jumlahTbs: detail.jumlahTbs,
          weight: detail.weight,
          brondolan: detail.brondolan,
        })),
        clientTimestamp: payload.clientTimestamp,
        deviceId: payload.deviceId,
      };

      // Upload to server
      const response = await ApiService.post('/panen/upload', uploadData);
      
      // Update local record with server response
      await this.panenRepository.updatePanen(item.panenId, {
        panenNumber: response.panenNumber,
        status: response.status,
        syncStatus: 'SYNCED',
        syncedAt: new Date().toISOString(),
      });

      console.log(`Successfully uploaded panen ${item.panenId}`);
      return true;
    } catch (error) {
      console.error(`Failed to upload panen ${item.panenId}:`, error);

      // Check for conflict (409) or duplicate error
      if (error instanceof Error && error.message.includes('409')) {
        await this.handleUploadConflict(item, error);
      } else {
        await this.panenRepository.updatePanenSyncStatus(item.panenId, 'FAILED');
      }

      return false;
    }
  }

  private async updatePanenOnServer(item: PanenSyncQueue): Promise<boolean> {
    try {
      const payload = JSON.parse(item.payload) as LocalPanen;

      // For now, we mainly handle status updates from approvals
      // Most panen updates will be handled by re-uploading
      const updateData = {
        status: payload.status,
        notes: payload.notes,
      };

      await ApiService.put(`/panen/${payload.id}`, updateData);
      
      await this.panenRepository.updatePanenSyncStatus(item.panenId, 'SYNCED');
      
      console.log(`Successfully updated panen ${item.panenId}`);
      return true;
    } catch (error) {
      console.error(`Failed to update panen ${item.panenId}:`, error);
      await this.panenRepository.updatePanenSyncStatus(item.panenId, 'FAILED');
      return false;
    }
  }

  private async deletePanenOnServer(item: PanenSyncQueue): Promise<boolean> {
    try {
      await ApiService.delete(`/panen/${item.panenId}`);
      
      // Remove from local database after successful server deletion
      await this.panenRepository.deletePanen(item.panenId);
      
      console.log(`Successfully deleted panen ${item.panenId}`);
      return true;
    } catch (error) {
      console.error(`Failed to delete panen ${item.panenId}:`, error);
      
      // If server says it doesn't exist (404), consider it successfully deleted
      if (error instanceof Error && error.message.includes('404')) {
        await this.panenRepository.deletePanen(item.panenId);
        return true;
      }
      
      return false;
    }
  }

  private async downloadServerUpdates(): Promise<void> {
    try {
      const lastSyncTime = await StorageService.getLastSyncTime();
      const userId = (await StorageService.getUserData())?.id;

      if (!userId) {
        console.log('No user ID found, skipping server updates download');
        return;
      }

      // Download panen updates for current user
      const params: any = {};
      if (lastSyncTime) {
        params.since = lastSyncTime;
      }

      const serverPanen = await ApiService.get(`/panen/mandor/${userId}`, { params });

      for (const serverRecord of serverPanen) {
        await this.handleServerPanenUpdate(serverRecord);
      }

      // Update last sync time
      await StorageService.setLastSyncTime(new Date().toISOString());
    } catch (error) {
      console.error('Failed to download server updates:', error);
    }
  }

  private async handleServerPanenUpdate(serverRecord: any): Promise<void> {
    const localPanen = await this.panenRepository.getPanenById(serverRecord.id);

    if (!localPanen) {
      // New record from server - this shouldn't normally happen for mandor
      // since they create their own records, but handle it just in case
      console.log(`Received new panen from server: ${serverRecord.id}`);
      return;
    }

    // Check for conflicts
    const hasConflict = this.detectConflict(localPanen, serverRecord);

    if (hasConflict) {
      await this.createConflictRecord(localPanen, serverRecord);
    } else {
      // Safe to update local record with server data
      await this.updateLocalPanenFromServer(localPanen, serverRecord);
    }
  }

  private detectConflict(localPanen: LocalPanen, serverRecord: any): boolean {
    // Only consider conflicts for specific fields that could be updated by both sides
    const conflictFields = ['status', 'rejectionReason', 'notes'];
    
    // If local record is already synced and server has newer data, check for conflicts
    if (localPanen.syncStatus === 'SYNCED') {
      const localUpdated = new Date(localPanen.updatedAt);
      const serverUpdated = new Date(serverRecord.updatedAt);
      
      if (serverUpdated > localUpdated) {
        // Check if any conflict-prone fields differ
        return conflictFields.some(field => {
          const localValue = localPanen[field as keyof LocalPanen];
          const serverValue = serverRecord[field];
          return localValue !== serverValue;
        });
      }
    }

    return false;
  }

  private async createConflictRecord(localPanen: LocalPanen, serverRecord: any): Promise<void> {
    const conflictFields = this.getConflictingFields(localPanen, serverRecord);

    await this.panenRepository.createConflict({
      panenId: localPanen.id,
      localData: JSON.stringify(localPanen),
      serverData: JSON.stringify(serverRecord),
      conflictType: 'UPDATE_CONFLICT',
      conflictFields: JSON.stringify(conflictFields),
    });

    // Mark local record as having conflict
    await this.panenRepository.updatePanenSyncStatus(localPanen.id, 'CONFLICT');

    console.log(`Created conflict record for panen ${localPanen.id}`);
  }

  private getConflictingFields(localPanen: LocalPanen, serverRecord: any): string[] {
    const conflictFields: string[] = [];
    const fieldsToCheck = ['status', 'rejectionReason', 'notes'];

    fieldsToCheck.forEach(field => {
      const localValue = localPanen[field as keyof LocalPanen];
      const serverValue = serverRecord[field];
      if (localValue !== serverValue) {
        conflictFields.push(field);
      }
    });

    return conflictFields;
  }

  private async updateLocalPanenFromServer(localPanen: LocalPanen, serverRecord: any): Promise<void> {
    const updates: Partial<LocalPanen> = {
      panenNumber: serverRecord.panenNumber,
      status: serverRecord.status,
      rejectionReason: serverRecord.rejectionReason,
      syncStatus: 'SYNCED',
      syncedAt: new Date().toISOString(),
    };

    await this.panenRepository.updatePanen(localPanen.id, updates);
    console.log(`Updated local panen ${localPanen.id} from server`);
  }

  private async handleUploadConflict(item: PanenSyncQueue, error: Error): Promise<void> {
    console.log(`Handling upload conflict for panen ${item.panenId}`);

    // Try to get the existing record from server
    try {
      const serverRecord = await ApiService.get(`/panen/${item.panenId}`);
      const localPanen = await this.panenRepository.getPanenById(item.panenId);

      if (localPanen) {
        await this.createConflictRecord(localPanen, serverRecord);
      }
    } catch (fetchError) {
      console.error('Failed to fetch conflicting record from server:', fetchError);
      
      // Mark as failed for retry
      await this.panenRepository.updatePanenSyncStatus(item.panenId, 'FAILED');
    }
  }

  private async handlePermanentSyncFailure(item: PanenSyncQueue): Promise<void> {
    console.warn(`Permanent sync failure for panen ${item.panenId} after ${item.maxRetries} attempts`);

    // Mark the panen record as permanently failed
    await this.panenRepository.updatePanenSyncStatus(item.panenId, 'FAILED');

    // Remove from sync queue
    await this.panenRepository.deleteSyncQueueItem(item.id);

    // Optionally notify user about the permanent failure
    // This could trigger a notification or UI update
  }

  // Manual sync operations
  async forceSyncPanen(panenId: string): Promise<boolean> {
    const panen = await this.panenRepository.getPanenById(panenId);
    if (!panen) {
      throw new Error(`Panen ${panenId} not found`);
    }

    // Add to high priority sync queue
    await this.panenRepository.addToSyncQueue(panenId, 'CREATE', panen);

    // Process immediately
    const queueItems = await this.panenRepository.getPendingSyncQueue();
    const targetItem = queueItems.find(item => item.panenId === panenId);

    if (targetItem) {
      await this.processSyncQueueItem(targetItem);
      return true;
    }

    return false;
  }

  async retryFailedSync(panenId: string): Promise<boolean> {
    const panen = await this.panenRepository.getPanenById(panenId);
    if (!panen || panen.syncStatus !== 'FAILED') {
      return false;
    }

    // Reset sync status and add back to queue
    await this.panenRepository.updatePanenSyncStatus(panenId, 'PENDING');
    await this.panenRepository.addToSyncQueue(panenId, 'CREATE', panen);

    return true;
  }

  // Conflict resolution
  async getUnresolvedConflicts(): Promise<PanenConflict[]> {
    return this.panenRepository.getUnresolvedConflicts();
  }

  async resolveConflict(
    conflictId: string, 
    resolution: 'KEEP_LOCAL' | 'KEEP_SERVER' | 'MERGE',
    userId: string
  ): Promise<void> {
    const conflicts = await this.panenRepository.getUnresolvedConflicts();
    const conflict = conflicts.find(c => c.id === conflictId);

    if (!conflict) {
      throw new Error(`Conflict ${conflictId} not found`);
    }

    const localData = JSON.parse(conflict.localData) as LocalPanen;
    const serverData = JSON.parse(conflict.serverData);

    let resolvedData: Partial<LocalPanen>;

    switch (resolution) {
      case 'KEEP_LOCAL':
        resolvedData = localData;
        break;
      case 'KEEP_SERVER':
        resolvedData = serverData;
        break;
      case 'MERGE':
        // Simple merge strategy - prefer server for status, local for other fields
        resolvedData = {
          ...localData,
          status: serverData.status,
          rejectionReason: serverData.rejectionReason,
        };
        break;
    }

    // Update local record
    await this.panenRepository.updatePanen(conflict.panenId, {
      ...resolvedData,
      syncStatus: 'SYNCED',
    });

    // Mark conflict as resolved
    await this.panenRepository.resolveConflict(conflictId, resolution, userId);

    console.log(`Resolved conflict ${conflictId} with strategy: ${resolution}`);
  }

  // Statistics
  async getSyncStatistics(): Promise<{
    pendingSync: number;
    failedSync: number;
    unresolvedConflicts: number;
    totalSynced: number;
  }> {
    const pendingPanen = await this.panenRepository.getPendingSyncPanen();
    const failedPanen = pendingPanen.filter(p => p.syncStatus === 'FAILED');
    const conflicts = await this.panenRepository.getUnresolvedConflicts();

    // Get total synced count
    const userId = (await StorageService.getUserData())?.id;
    const stats = userId ? await this.panenRepository.getPanenStatistics(userId) : null;

    return {
      pendingSync: pendingPanen.length,
      failedSync: failedPanen.length,
      unresolvedConflicts: conflicts.length,
      totalSynced: stats ? stats.totalPanen - pendingPanen.length : 0,
    };
  }

  // Cleanup operations
  async cleanupOldSyncData(): Promise<void> {
    // Remove completed sync queue items older than 7 days
    // Remove resolved conflicts older than 30 days
    // This would be implemented based on your cleanup requirements
  }
}