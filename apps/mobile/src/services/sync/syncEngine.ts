import NetInfo from '@react-native-community/netinfo';
import { executeQuery } from '../storage/database';
import { StorageService } from '../storage/storageService';
import { SyncQueueItem, SyncRequest, SyncResponse, NetworkStatus } from '../../../core/dto/SyncDto';
import { ApiService } from '../api/apiService';

export class SyncEngine {
  private static instance: SyncEngine;
  private syncInProgress = false;
  private networkStatus: NetworkStatus = {
    isConnected: false,
    isInternetReachable: false,
    type: 'none'
  };

  private constructor() {}

  static getInstance(): SyncEngine {
    if (!SyncEngine.instance) {
      SyncEngine.instance = new SyncEngine();
    }
    return SyncEngine.instance;
  }

  async initialize(): Promise<void> {
    this.setupNetworkListener();
  }

  private setupNetworkListener(): void {
    NetInfo.addEventListener((state) => {
      this.networkStatus = {
        isConnected: state.isConnected || false,
        isInternetReachable: state.isInternetReachable || false,
        type: state.type
      };

      if (this.networkStatus.isConnected && this.networkStatus.isInternetReachable) {
        this.startSync();
      }
    });
  }

  async addToSyncQueue(
    tableName: string,
    recordId: string,
    action: 'CREATE' | 'UPDATE' | 'DELETE',
    data?: any
  ): Promise<void> {
    const queueItem: SyncQueueItem = {
      id: this.generateId(),
      tableName,
      recordId,
      action,
      data,
      createdAt: new Date().toISOString(),
      retryCount: 0
    };

    await executeQuery(
      `INSERT INTO sync_queue (id, table_name, record_id, action, data, created_at, retry_count)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        queueItem.id,
        queueItem.tableName,
        queueItem.recordId,
        queueItem.action,
        JSON.stringify(queueItem.data),
        queueItem.createdAt,
        queueItem.retryCount
      ]
    );

    if (this.canSync()) {
      this.startSync();
    }
  }

  async startSync(): Promise<void> {
    if (this.syncInProgress || !this.canSync()) {
      return;
    }

    this.syncInProgress = true;

    try {
      console.log('Starting sync...');
      
      const queueItems = await this.getPendingSyncItems();
      
      if (queueItems.length === 0) {
        console.log('No items to sync');
        return;
      }

      const lastSyncTime = await StorageService.getLastSyncTime();
      
      const syncRequest: SyncRequest = {
        items: queueItems,
        lastSyncTime: lastSyncTime || undefined
      };

      const response = await ApiService.sync(syncRequest);
      
      if (response.success) {
        await this.processSyncResponse(response);
        await StorageService.setLastSyncTime(response.newSyncTime);
        console.log('Sync completed successfully');
      } else {
        console.error('Sync failed');
      }
    } catch (error) {
      console.error('Sync error:', error);
      await this.handleSyncError();
    } finally {
      this.syncInProgress = false;
    }
  }

  private async getPendingSyncItems(): Promise<SyncQueueItem[]> {
    const result = await executeQuery(
      `SELECT * FROM sync_queue ORDER BY created_at ASC LIMIT 50`
    );

    return result.map((row: any) => ({
      id: row.id,
      tableName: row.table_name,
      recordId: row.record_id,
      action: row.action,
      data: row.data ? JSON.parse(row.data) : undefined,
      createdAt: row.created_at,
      retryCount: row.retry_count
    }));
  }

  private async processSyncResponse(response: SyncResponse): Promise<void> {
    // Remove successfully processed items from queue
    for (const itemId of response.processedItems) {
      await executeQuery(`DELETE FROM sync_queue WHERE id = ?`, [itemId]);
    }

    // Handle failed items
    for (const failedItem of response.failedItems) {
      if (failedItem.retryable) {
        await executeQuery(
          `UPDATE sync_queue SET retry_count = retry_count + 1 WHERE id = ?`,
          [failedItem.id]
        );
      } else {
        await executeQuery(`DELETE FROM sync_queue WHERE id = ?`, [failedItem.id]);
      }
    }

    // Update local data with server data
    if (response.serverData) {
      await this.updateLocalDataFromServer(response.serverData);
    }
  }

  private async updateLocalDataFromServer(serverData: any): Promise<void> {
    // Update master data tables with server data
    if (serverData.companies) {
      await this.updateTableFromServer('companies', serverData.companies);
    }
    
    if (serverData.estates) {
      await this.updateTableFromServer('estates', serverData.estates);
    }
    
    if (serverData.divisi) {
      await this.updateTableFromServer('divisi', serverData.divisi);
    }
    
    if (serverData.blok) {
      await this.updateTableFromServer('blok', serverData.blok);
    }
    
    if (serverData.karyawan) {
      await this.updateTableFromServer('karyawan', serverData.karyawan);
    }

    // Update transaction data
    if (serverData.panen) {
      await this.updateTableFromServer('panen', serverData.panen);
    }
    
    if (serverData.approvals) {
      await this.updateTableFromServer('approval', serverData.approvals);
    }
    
    if (serverData.gateChecks) {
      await this.updateTableFromServer('gate_check', serverData.gateChecks);
    }
  }

  private async updateTableFromServer(tableName: string, data: any[]): Promise<void> {
    for (const record of data) {
      const existingResult = await executeQuery(
        `SELECT id FROM ${tableName} WHERE id = ?`,
        [record.id]
      );

      if (existingResult.length > 0) {
        // Update existing record
        const updateFields = Object.keys(record)
          .filter(key => key !== 'id')
          .map(key => `${key} = ?`)
          .join(', ');
        
        const updateValues = Object.keys(record)
          .filter(key => key !== 'id')
          .map(key => record[key]);
        
        await executeQuery(
          `UPDATE ${tableName} SET ${updateFields}, synced = 1 WHERE id = ?`,
          [...updateValues, record.id]
        );
      } else {
        // Insert new record
        const insertFields = Object.keys(record).join(', ');
        const insertPlaceholders = Object.keys(record).map(() => '?').join(', ');
        const insertValues = Object.values(record);

        await executeQuery(
          `INSERT INTO ${tableName} (${insertFields}, synced) VALUES (${insertPlaceholders}, 1)`,
          insertValues
        );
      }
    }
  }

  private async handleSyncError(): Promise<void> {
    // Increment retry count for all pending items
    await executeQuery(
      `UPDATE sync_queue SET retry_count = retry_count + 1 
       WHERE retry_count < 5`
    );

    // Remove items that have failed too many times
    await executeQuery(`DELETE FROM sync_queue WHERE retry_count >= 5`);
  }

  private canSync(): boolean {
    return this.networkStatus.isConnected && this.networkStatus.isInternetReachable;
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  getNetworkStatus(): NetworkStatus {
    return this.networkStatus;
  }

  isSyncInProgress(): boolean {
    return this.syncInProgress;
  }

  async forceSync(): Promise<void> {
    if (this.canSync()) {
      await this.startSync();
    } else {
      throw new Error('No network connection available');
    }
  }

  static async pauseSync(): Promise<void> {
    const instance = SyncEngine.getInstance();
    instance.syncInProgress = false;
    console.log('Sync paused');
  }

  static async resumeSync(): Promise<void> {
    const instance = SyncEngine.getInstance();
    if (instance.canSync()) {
      await instance.startSync();
    }
    console.log('Sync resumed');
  }

  async getPendingUploadCount(): Promise<number> {
    const result = await executeQuery(`SELECT COUNT(*) as count FROM sync_queue`);
    return result[0]?.count || 0;
  }

  // Enhanced conflict resolution
  private async resolveConflict(
    localData: any,
    serverData: any,
    tableName: string
  ): Promise<any> {
    console.log(`Resolving conflict for ${tableName}:`, { localData, serverData });

    // Default strategy: server wins for master data, latest timestamp wins for transaction data
    const masterDataTables = ['companies', 'estates', 'divisi', 'blok', 'karyawan'];
    
    if (masterDataTables.includes(tableName)) {
      // For master data, server always wins
      return serverData;
    } else {
      // For transaction data, compare timestamps
      const localTime = new Date(localData.updated_at || localData.created_at);
      const serverTime = new Date(serverData.updated_at || serverData.created_at);
      
      if (serverTime >= localTime) {
        return serverData;
      } else {
        // Local data is newer, keep it and mark for upload
        await this.addToSyncQueue(tableName, localData.id, 'UPDATE', localData);
        return localData;
      }
    }
  }

  // Batch sync for better performance
  async batchSync(items: SyncQueueItem[]): Promise<void> {
    const batchSize = 20;
    const batches = [];
    
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }

    for (const batch of batches) {
      if (!this.canSync()) break;
      
      try {
        const syncRequest: SyncRequest = {
          items: batch,
          lastSyncTime: await StorageService.getLastSyncTime()
        };

        const response = await ApiService.sync(syncRequest);
        if (response.success) {
          await this.processSyncResponse(response);
        }
      } catch (error) {
        console.error('Batch sync error:', error);
        // Continue with next batch
      }
    }
  }
}