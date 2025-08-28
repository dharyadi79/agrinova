/**
 * Offline-First Sync Engine for Agrinova Mobile
 * Handles bidirectional synchronization between local SQLite and server API
 * Implements conflict resolution and ensures data consistency
 */

import { NetworkStatusService } from '../network/networkStatusService';
import { executeQuery, executeTransaction } from '../storage/database';
import { ApiService } from '../api/apiService';
import { EventEmitter } from '../../utils/EventEmitter';
import { SyncOperation, SyncConflict, SyncStats, NetworkStatus } from '../../types';

export interface SyncConfig {
  syncInterval: number; // milliseconds
  batchSize: number;
  maxRetries: number;
  conflictResolutionStrategy: 'SERVER_WINS' | 'CLIENT_WINS' | 'MANUAL' | 'TIMESTAMP_WINS';
  enableBackgroundSync: boolean;
  compressionEnabled: boolean;
  encryptionEnabled: boolean;
}

export interface SyncResult {
  success: boolean;
  syncedCount: number;
  failedCount: number;
  conflictsCount: number;
  errors: string[];
  duration: number;
}

export class OfflineFirstSyncEngine {
  private static instance: OfflineFirstSyncEngine;
  private eventEmitter: EventEmitter;
  private syncTimer: NodeJS.Timeout | null = null;
  private isSyncing = false;
  private config: SyncConfig;
  private lastSyncTimestamp: string | null = null;

  private constructor() {
    this.eventEmitter = new EventEmitter();
    this.config = {
      syncInterval: 300000, // 5 minutes
      batchSize: 50,
      maxRetries: 3,
      conflictResolutionStrategy: 'TIMESTAMP_WINS',
      enableBackgroundSync: true,
      compressionEnabled: true,
      encryptionEnabled: false
    };
  }

  static getInstance(): OfflineFirstSyncEngine {
    if (!OfflineFirstSyncEngine.instance) {
      OfflineFirstSyncEngine.instance = new OfflineFirstSyncEngine();
    }
    return OfflineFirstSyncEngine.instance;
  }

  /**
   * Initialize the sync engine
   */
  async initialize(): Promise<void> {
    try {
      console.log('🔄 Initializing Offline-First Sync Engine...');
      
      // Load configuration from database
      await this.loadConfiguration();
      
      // Set up network status monitoring
      NetworkStatusService.subscribeToNetworkChanges(this.onNetworkStatusChange.bind(this));
      
      // Start periodic sync if enabled and online
      if (this.config.enableBackgroundSync && await NetworkStatusService.isOnline()) {
        this.startPeriodicSync();
      }

      // Load last sync timestamp
      this.lastSyncTimestamp = await this.getLastSyncTimestamp();
      
      console.log('✅ Sync Engine initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize sync engine:', error);
      throw error;
    }
  }

  /**
   * Start automatic periodic synchronization
   */
  startPeriodicSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }

    this.syncTimer = setInterval(async () => {
      if (!this.isSyncing && await NetworkStatusService.isOnline()) {
        await this.performFullSync();
      }
    }, this.config.syncInterval);

    console.log(`🔄 Periodic sync started (interval: ${this.config.syncInterval}ms)`);
  }

  /**
   * Stop automatic synchronization
   */
  stopPeriodicSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
      console.log('⏹️ Periodic sync stopped');
    }
  }

  /**
   * Perform a full synchronization cycle
   */
  async performFullSync(): Promise<SyncResult> {
    if (this.isSyncing) {
      console.warn('Sync already in progress, skipping...');
      return {
        success: false,
        syncedCount: 0,
        failedCount: 0,
        conflictsCount: 0,
        errors: ['Sync already in progress'],
        duration: 0
      };
    }

    const startTime = Date.now();
    this.isSyncing = true;

    try {
      console.log('🚀 Starting full sync...');
      this.eventEmitter.emit('sync:started', { timestamp: new Date().toISOString() });

      // Check network connectivity
      if (!await NetworkStatusService.isOnline()) {
        throw new Error('No network connection available');
      }

      // Step 1: Upload local changes to server
      const uploadResult = await this.uploadLocalChanges();
      
      // Step 2: Download server changes to local
      const downloadResult = await this.downloadServerChanges();
      
      // Step 3: Process and resolve conflicts
      const conflictResult = await this.processConflicts();

      // Step 4: Update sync timestamp
      await this.updateLastSyncTimestamp();

      const result: SyncResult = {
        success: true,
        syncedCount: uploadResult.syncedCount + downloadResult.syncedCount,
        failedCount: uploadResult.failedCount + downloadResult.failedCount,
        conflictsCount: conflictResult.conflictsCount,
        errors: [...uploadResult.errors, ...downloadResult.errors, ...conflictResult.errors],
        duration: Date.now() - startTime
      };

      console.log(`✅ Full sync completed in ${result.duration}ms:`, {
        synced: result.syncedCount,
        failed: result.failedCount,
        conflicts: result.conflictsCount
      });

      this.eventEmitter.emit('sync:completed', result);
      return result;

    } catch (error) {
      const result: SyncResult = {
        success: false,
        syncedCount: 0,
        failedCount: 0,
        conflictsCount: 0,
        errors: [error instanceof Error ? error.message : 'Unknown sync error'],
        duration: Date.now() - startTime
      };

      console.error('❌ Full sync failed:', error);
      this.eventEmitter.emit('sync:failed', { error, result });
      return result;

    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Upload pending local changes to server
   */
  private async uploadLocalChanges(): Promise<{ syncedCount: number; failedCount: number; errors: string[] }> {
    console.log('📤 Uploading local changes...');
    
    const pendingOperations = await this.getPendingSyncOperations();
    const result = { syncedCount: 0, failedCount: 0, errors: [] };

    // Process operations in batches
    for (let i = 0; i < pendingOperations.length; i += this.config.batchSize) {
      const batch = pendingOperations.slice(i, i + this.config.batchSize);
      
      for (const operation of batch) {
        try {
          await this.uploadOperation(operation);
          await this.markOperationAsCompleted(operation.id);
          result.syncedCount++;
          
        } catch (error) {
          console.error(`Failed to upload operation ${operation.id}:`, error);
          await this.incrementRetryCount(operation.id);
          
          if (operation.retryCount >= this.config.maxRetries) {
            result.failedCount++;
            result.errors.push(`Max retries exceeded for ${operation.tableName}:${operation.recordId}`);
          }
        }
      }
    }

    console.log(`📤 Upload completed: ${result.syncedCount} synced, ${result.failedCount} failed`);
    return result;
  }

  /**
   * Download server changes to local database
   */
  private async downloadServerChanges(): Promise<{ syncedCount: number; failedCount: number; errors: string[] }> {
    console.log('📥 Downloading server changes...');
    
    const result = { syncedCount: 0, failedCount: 0, errors: [] };
    const tables = ['panen', 'gate_checks', 'approvals', 'companies', 'estates', 'divisi', 'blok', 'karyawan'];

    for (const table of tables) {
      try {
        const changes = await this.fetchServerChanges(table, this.lastSyncTimestamp);
        
        for (const change of changes) {
          try {
            const conflictDetected = await this.detectConflict(table, change);
            
            if (conflictDetected) {
              await this.recordConflict(table, change, conflictDetected);
            } else {
              await this.applyServerChange(table, change);
              result.syncedCount++;
            }
          } catch (error) {
            console.error(`Failed to apply change for ${table}:${change.id}:`, error);
            result.failedCount++;
            result.errors.push(`Failed to apply ${table} change: ${change.id}`);
          }
        }
      } catch (error) {
        console.error(`Failed to fetch server changes for ${table}:`, error);
        result.errors.push(`Failed to fetch ${table} changes`);
      }
    }

    console.log(`📥 Download completed: ${result.syncedCount} synced, ${result.failedCount} failed`);
    return result;
  }

  /**
   * Process and resolve synchronization conflicts
   */
  private async processConflicts(): Promise<{ conflictsCount: number; errors: string[] }> {
    console.log('⚔️ Processing conflicts...');
    
    const conflicts = await this.getUnresolvedConflicts();
    const result = { conflictsCount: conflicts.length, errors: [] };

    for (const conflict of conflicts) {
      try {
        await this.resolveConflict(conflict);
      } catch (error) {
        console.error(`Failed to resolve conflict ${conflict.id}:`, error);
        result.errors.push(`Failed to resolve conflict: ${conflict.id}`);
      }
    }

    console.log(`⚔️ Conflict processing completed: ${result.conflictsCount} conflicts`);
    return result;
  }

  /**
   * Upload a single operation to the server
   */
  private async uploadOperation(operation: SyncOperation): Promise<void> {
    const { tableName, recordId, action, payload } = operation;
    
    switch (action) {
      case 'CREATE':
        await ApiService.post(`/api/${tableName}`, payload);
        break;
      case 'UPDATE':
        await ApiService.put(`/api/${tableName}/${recordId}`, payload);
        break;
      case 'DELETE':
        await ApiService.delete(`/api/${tableName}/${recordId}`);
        break;
      default:
        throw new Error(`Unknown sync action: ${action}`);
    }
  }

  /**
   * Fetch server changes for a specific table
   */
  private async fetchServerChanges(tableName: string, since: string | null): Promise<any[]> {
    const params = since ? { since } : {};
    const response = await ApiService.get(`/api/sync/${tableName}`, { params });
    return response.data || [];
  }

  /**
   * Apply a server change to local database
   */
  private async applyServerChange(tableName: string, change: any): Promise<void> {
    const { id, action, data } = change;
    
    switch (action) {
      case 'CREATE':
      case 'UPDATE':
        await this.upsertRecord(tableName, data);
        break;
      case 'DELETE':
        await this.deleteRecord(tableName, id);
        break;
      default:
        throw new Error(`Unknown server action: ${action}`);
    }
  }

  /**
   * Detect if there's a conflict between local and server data
   */
  private async detectConflict(tableName: string, serverChange: any): Promise<any | null> {
    const localRecord = await executeQuery(
      `SELECT * FROM ${tableName} WHERE id = ? AND synced_at IS NULL`,
      [serverChange.id]
    );

    if (localRecord.length > 0 && localRecord[0].version !== serverChange.data.version) {
      return localRecord[0];
    }

    return null;
  }

  /**
   * Record a synchronization conflict
   */
  private async recordConflict(tableName: string, serverChange: any, localData: any): Promise<void> {
    await executeQuery(`
      INSERT INTO sync_conflicts (
        id, table_name, record_id, local_data, server_data, conflict_type, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `, [
      `conflict_${Date.now()}_${Math.random()}`,
      tableName,
      serverChange.id,
      JSON.stringify(localData),
      JSON.stringify(serverChange.data),
      'UPDATE_CONFLICT'
    ]);
  }

  /**
   * Resolve a synchronization conflict
   */
  private async resolveConflict(conflict: SyncConflict): Promise<void> {
    const { tableName, recordId, localData, serverData, resolutionStrategy } = conflict;
    const strategy = resolutionStrategy || this.config.conflictResolutionStrategy;

    let resolvedData: any;

    switch (strategy) {
      case 'SERVER_WINS':
        resolvedData = JSON.parse(serverData);
        break;
      case 'CLIENT_WINS':
        resolvedData = JSON.parse(localData);
        break;
      case 'TIMESTAMP_WINS':
        const local = JSON.parse(localData);
        const server = JSON.parse(serverData);
        resolvedData = new Date(local.updated_at) > new Date(server.updated_at) ? local : server;
        break;
      case 'MANUAL':
        // For manual resolution, we'll emit an event and wait for user intervention
        this.eventEmitter.emit('sync:manual_resolution_required', conflict);
        return;
      default:
        throw new Error(`Unknown conflict resolution strategy: ${strategy}`);
    }

    // Apply resolved data
    await this.upsertRecord(tableName, resolvedData);
    
    // Mark conflict as resolved
    await executeQuery(
      'UPDATE sync_conflicts SET resolved = 1, resolved_at = datetime(\'now\'), resolved_by = ? WHERE id = ?',
      ['SYSTEM', conflict.id]
    );
  }

  /**
   * Upsert a record in the local database
   */
  private async upsertRecord(tableName: string, data: any): Promise<void> {
    // This would contain table-specific upsert logic
    // For now, we'll use a generic approach
    const columns = Object.keys(data);
    const values = Object.values(data);
    const placeholders = columns.map(() => '?').join(', ');
    const updateClauses = columns.map(col => `${col} = ?`).join(', ');

    await executeQuery(`
      INSERT OR REPLACE INTO ${tableName} (${columns.join(', ')})
      VALUES (${placeholders})
    `, values);
  }

  /**
   * Delete a record from the local database
   */
  private async deleteRecord(tableName: string, id: string): Promise<void> {
    await executeQuery(`DELETE FROM ${tableName} WHERE id = ?`, [id]);
  }

  /**
   * Get pending sync operations from queue
   */
  private async getPendingSyncOperations(): Promise<SyncOperation[]> {
    const results = await executeQuery(`
      SELECT * FROM sync_queue 
      WHERE processed_at IS NULL 
      AND (scheduled_at IS NULL OR scheduled_at <= datetime('now'))
      ORDER BY priority ASC, created_at ASC
    `);

    return results.map(row => ({
      id: row.id,
      tableName: row.table_name,
      recordId: row.record_id,
      action: row.action as 'CREATE' | 'UPDATE' | 'DELETE',
      payload: JSON.parse(row.payload),
      priority: row.priority,
      retryCount: row.retry_count,
      maxRetries: row.max_retries,
      lastError: row.last_error,
      scheduledAt: row.scheduled_at,
      createdAt: row.created_at,
      processedAt: row.processed_at
    }));
  }

  /**
   * Get unresolved conflicts
   */
  private async getUnresolvedConflicts(): Promise<SyncConflict[]> {
    const results = await executeQuery(
      'SELECT * FROM sync_conflicts WHERE resolved = 0 ORDER BY created_at ASC'
    );

    return results.map(row => ({
      id: row.id,
      tableName: row.table_name,
      recordId: row.record_id,
      localData: row.local_data,
      serverData: row.server_data,
      conflictType: row.conflict_type as 'UPDATE_CONFLICT' | 'DELETE_CONFLICT' | 'CREATE_CONFLICT',
      resolutionStrategy: row.resolution_strategy as 'SERVER_WINS' | 'CLIENT_WINS' | 'MERGE' | 'MANUAL',
      resolved: Boolean(row.resolved),
      resolvedBy: row.resolved_by,
      resolvedAt: row.resolved_at,
      createdAt: row.created_at
    }));
  }

  /**
   * Mark sync operation as completed
   */
  private async markOperationAsCompleted(operationId: string): Promise<void> {
    await executeQuery(
      'UPDATE sync_queue SET processed_at = datetime(\'now\') WHERE id = ?',
      [operationId]
    );
  }

  /**
   * Increment retry count for failed operation
   */
  private async incrementRetryCount(operationId: string): Promise<void> {
    await executeQuery(`
      UPDATE sync_queue 
      SET retry_count = retry_count + 1,
          last_error = ?,
          scheduled_at = datetime('now', '+' || (retry_count + 1) * 60 || ' seconds')
      WHERE id = ?
    `, ['Sync failed, will retry', operationId]);
  }

  /**
   * Network status change handler
   */
  private async onNetworkStatusChange(status: NetworkStatus): Promise<void> {
    console.log(`📡 Network status changed:`, status);
    
    if (status.isConnected && !this.isSyncing) {
      console.log('🌐 Connection restored, starting sync...');
      await this.performFullSync();
    } else if (!status.isConnected) {
      console.log('📴 Connection lost, stopping periodic sync');
      this.stopPeriodicSync();
    }

    this.eventEmitter.emit('sync:network_status_changed', status);
  }

  /**
   * Queue a sync operation
   */
  async queueSyncOperation(
    tableName: string,
    recordId: string,
    action: 'CREATE' | 'UPDATE' | 'DELETE',
    payload: any,
    priority: number = 1
  ): Promise<void> {
    const operationId = `sync_${Date.now()}_${Math.random()}`;
    
    await executeQuery(`
      INSERT INTO sync_queue (
        id, table_name, record_id, action, payload, priority, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `, [
      operationId,
      tableName,
      recordId,
      action,
      JSON.stringify(payload),
      priority
    ]);

    console.log(`📋 Queued sync operation: ${action} ${tableName}:${recordId}`);

    // Trigger immediate sync if online
    if (await NetworkStatusService.isOnline() && !this.isSyncing) {
      setTimeout(() => this.performFullSync(), 1000); // Debounce multiple rapid operations
    }
  }

  /**
   * Get sync statistics
   */
  async getSyncStats(): Promise<SyncStats> {
    const stats = await executeQuery(`
      SELECT 
        COUNT(*) as total_operations,
        COUNT(CASE WHEN processed_at IS NOT NULL THEN 1 END) as completed_operations,
        COUNT(CASE WHEN retry_count >= max_retries THEN 1 END) as failed_operations,
        COUNT(CASE WHEN processed_at IS NULL THEN 1 END) as pending_operations
      FROM sync_queue
    `);

    const conflicts = await executeQuery('SELECT COUNT(*) as count FROM sync_conflicts WHERE resolved = 0');

    return {
      totalOperations: stats[0].total_operations,
      completedOperations: stats[0].completed_operations,
      failedOperations: stats[0].failed_operations,
      pendingOperations: stats[0].pending_operations,
      conflictsCount: conflicts[0].count,
      lastSyncAt: this.lastSyncTimestamp,
      estimatedTimeRemaining: this.calculateEstimatedTime()
    };
  }

  /**
   * Configuration management
   */
  private async loadConfiguration(): Promise<void> {
    const settings = await executeQuery(
      'SELECT key, value, data_type FROM app_settings WHERE key LIKE "sync_%"'
    );

    for (const setting of settings) {
      const key = setting.key.replace('sync_', '');
      let value = setting.value;

      // Convert based on data type
      if (setting.data_type === 'number') {
        value = parseFloat(value);
      } else if (setting.data_type === 'boolean') {
        value = value === 'true';
      }

      if (key in this.config) {
        (this.config as any)[key] = value;
      }
    }
  }

  private async getLastSyncTimestamp(): Promise<string | null> {
    const result = await executeQuery(
      'SELECT value FROM app_settings WHERE key = "last_sync_timestamp"'
    );
    return result.length > 0 ? result[0].value : null;
  }

  private async updateLastSyncTimestamp(): Promise<void> {
    const timestamp = new Date().toISOString();
    await executeQuery(`
      INSERT OR REPLACE INTO app_settings (key, value, data_type, created_at, updated_at)
      VALUES ('last_sync_timestamp', ?, 'string', datetime('now'), datetime('now'))
    `, [timestamp]);
    
    this.lastSyncTimestamp = timestamp;
  }

  private calculateEstimatedTime(): number | undefined {
    // Simple estimation based on current sync rate
    // This would be more sophisticated in a real implementation
    return undefined;
  }

  // Event subscription methods
  onSyncStarted(callback: (data: any) => void): () => void {
    return this.eventEmitter.on('sync:started', callback);
  }

  onSyncCompleted(callback: (result: SyncResult) => void): () => void {
    return this.eventEmitter.on('sync:completed', callback);
  }

  onSyncFailed(callback: (data: { error: any; result: SyncResult }) => void): () => void {
    return this.eventEmitter.on('sync:failed', callback);
  }

  onConflictDetected(callback: (conflict: SyncConflict) => void): () => void {
    return this.eventEmitter.on('sync:manual_resolution_required', callback);
  }

  onNetworkStatusChanged(callback: (status: NetworkStatus) => void): () => void {
    return this.eventEmitter.on('sync:network_status_changed', callback);
  }
}