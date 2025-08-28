import { executeQuery } from '../database';
import {
  LocalPanen,
  LocalPanenDetail,
  PanenSyncQueue,
  PanenConflict,
  transformToLocalPanen,
  transformToLocalPanenDetail,
  transformToDatabaseRow,
  transformDetailToDatabaseRow,
  CREATE_PANEN_TABLES_SQL,
} from '../models/panenModels';
import { CreatePanenRequest } from '../../../../domains/panen/entities/Panen';

export class PanenRepository {
  private static instance: PanenRepository;

  private constructor() {}

  static getInstance(): PanenRepository {
    if (!PanenRepository.instance) {
      PanenRepository.instance = new PanenRepository();
    }
    return PanenRepository.instance;
  }

  async initializeTables(): Promise<void> {
    try {
      await executeQuery(CREATE_PANEN_TABLES_SQL);
      console.log('Panen tables initialized successfully');
    } catch (error) {
      console.error('Failed to initialize panen tables:', error);
      throw error;
    }
  }

  // Create operations
  async createPanen(panenData: CreatePanenRequest, mandorId: string, deviceId: string): Promise<LocalPanen> {
    const now = new Date().toISOString();
    const panenId = this.generateId();

    // Calculate totals
    const totalEmployees = panenData.details.length;
    const totalTbs = panenData.details.reduce((sum, detail) => sum + detail.jumlahTbs, 0);
    const totalWeight = panenData.details.reduce((sum, detail) => sum + detail.tonase, 0);
    const totalBrondolan = 0; // Will be calculated from details

    const panen: LocalPanen = {
      id: panenId,
      blockId: panenData.blokId,
      estateId: panenData.estateId,
      harvestDate: panenData.tanggal,
      mandorId,
      shift: panenData.shift,
      notes: '',
      status: 'DRAFT',
      totalEmployees,
      totalTbs,
      totalWeight,
      totalBrondolan,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'PENDING',
      syncRetryCount: 0,
      deviceId,
      clientTimestamp: now,
    };

    try {
      // Insert panen record
      const dbRow = transformToDatabaseRow(panen);
      const insertFields = Object.keys(dbRow).join(', ');
      const insertPlaceholders = Object.keys(dbRow).map(() => '?').join(', ');
      const insertValues = Object.values(dbRow);

      await executeQuery(
        `INSERT INTO local_panen (${insertFields}) VALUES (${insertPlaceholders})`,
        insertValues
      );

      // Insert detail records
      for (const detail of panenData.details) {
        await this.createPanenDetail({
          id: this.generateId(),
          panenId,
          employeeId: detail.karyawanId,
          employeeName: detail.karyawanNama,
          jenisTbs: detail.jenisTbs,
          jumlahTbs: detail.jumlahTbs,
          weight: detail.tonase,
          brondolan: 0,
          createdAt: now,
          updatedAt: now,
          syncStatus: 'PENDING',
        });
      }

      // Add to sync queue
      await this.addToSyncQueue(panenId, 'CREATE', panen);

      return panen;
    } catch (error) {
      console.error('Failed to create panen:', error);
      throw error;
    }
  }

  async createPanenDetail(detail: LocalPanenDetail): Promise<void> {
    const dbRow = transformDetailToDatabaseRow(detail);
    const insertFields = Object.keys(dbRow).join(', ');
    const insertPlaceholders = Object.keys(dbRow).map(() => '?').join(', ');
    const insertValues = Object.values(dbRow);

    await executeQuery(
      `INSERT INTO local_panen_detail (${insertFields}) VALUES (${insertPlaceholders})`,
      insertValues
    );
  }

  // Read operations
  async getPanenById(id: string): Promise<LocalPanen | null> {
    const result = await executeQuery('SELECT * FROM local_panen WHERE id = ?', [id]);
    
    if (result.rows.length === 0) {
      return null;
    }

    return transformToLocalPanen(result.rows._array[0]);
  }

  async getPanenWithDetails(id: string): Promise<{ panen: LocalPanen; details: LocalPanenDetail[] } | null> {
    const panen = await this.getPanenById(id);
    if (!panen) {
      return null;
    }

    const details = await this.getPanenDetails(id);
    return { panen, details };
  }

  async getPanenDetails(panenId: string): Promise<LocalPanenDetail[]> {
    const result = await executeQuery(
      'SELECT * FROM local_panen_detail WHERE panen_id = ? ORDER BY created_at',
      [panenId]
    );

    return result.rows._array.map(transformToLocalPanenDetail);
  }

  async getPanenByMandor(
    mandorId: string,
    limit = 20,
    offset = 0,
    status?: string
  ): Promise<LocalPanen[]> {
    let query = 'SELECT * FROM local_panen WHERE mandor_id = ?';
    const params: any[] = [mandorId];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const result = await executeQuery(query, params);
    return result.rows._array.map(transformToLocalPanen);
  }

  async getPendingSyncPanen(): Promise<LocalPanen[]> {
    const result = await executeQuery(
      `SELECT * FROM local_panen 
       WHERE sync_status IN ('PENDING', 'FAILED') 
       ORDER BY created_at ASC`,
      []
    );

    return result.rows._array.map(transformToLocalPanen);
  }

  async getDraftPanen(mandorId: string): Promise<LocalPanen[]> {
    const result = await executeQuery(
      'SELECT * FROM local_panen WHERE mandor_id = ? AND status = "DRAFT" ORDER BY updated_at DESC',
      [mandorId]
    );

    return result.rows._array.map(transformToLocalPanen);
  }

  // Update operations
  async updatePanen(id: string, updates: Partial<LocalPanen>): Promise<void> {
    const updatedData = {
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    const updateFields = Object.keys(updatedData)
      .filter(key => updatedData[key] !== undefined)
      .map(key => `${this.camelToSnake(key)} = ?`)
      .join(', ');

    const updateValues = Object.keys(updatedData)
      .filter(key => updatedData[key] !== undefined)
      .map(key => updatedData[key]);

    await executeQuery(
      `UPDATE local_panen SET ${updateFields} WHERE id = ?`,
      [...updateValues, id]
    );

    // Add to sync queue if it's a significant update
    if (updates.status === 'PENDING') {
      const panen = await this.getPanenById(id);
      if (panen) {
        await this.addToSyncQueue(id, 'UPDATE', panen);
      }
    }
  }

  async updatePanenSyncStatus(id: string, syncStatus: LocalPanen['syncStatus'], syncedAt?: string): Promise<void> {
    const updates: any = {
      sync_status: syncStatus,
      updated_at: new Date().toISOString(),
    };

    if (syncedAt) {
      updates.synced_at = syncedAt;
    }

    if (syncStatus === 'FAILED') {
      updates.sync_retry_count = 'sync_retry_count + 1';
      updates.last_sync_attempt = new Date().toISOString();
    } else if (syncStatus === 'SYNCED') {
      updates.sync_retry_count = 0;
    }

    const updateFields = Object.keys(updates)
      .map(key => key === 'sync_retry_count' && updates[key].includes('+') 
        ? `${key} = ${updates[key]}` 
        : `${key} = ?`)
      .join(', ');

    const updateValues = Object.keys(updates)
      .filter(key => !(key === 'sync_retry_count' && updates[key].includes('+')))
      .map(key => updates[key]);

    await executeQuery(
      `UPDATE local_panen SET ${updateFields} WHERE id = ?`,
      [...updateValues, id]
    );
  }

  // Delete operations
  async deletePanen(id: string): Promise<void> {
    await executeQuery('DELETE FROM local_panen WHERE id = ?', [id]);
    // Details will be deleted by CASCADE
  }

  async deleteDraftPanen(id: string): Promise<void> {
    await executeQuery('DELETE FROM local_panen WHERE id = ? AND status = "DRAFT"', [id]);
  }

  // Sync queue operations
  async addToSyncQueue(panenId: string, action: 'CREATE' | 'UPDATE' | 'DELETE', payload: any): Promise<void> {
    const queueItem: PanenSyncQueue = {
      id: this.generateId(),
      panenId,
      action,
      payload: JSON.stringify(payload),
      priority: action === 'CREATE' ? 3 : action === 'UPDATE' ? 2 : 1,
      createdAt: new Date().toISOString(),
      retryCount: 0,
      maxRetries: 3,
      status: 'PENDING',
    };

    await executeQuery(
      `INSERT INTO panen_sync_queue 
       (id, panen_id, action, payload, priority, created_at, retry_count, max_retries, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        queueItem.id,
        queueItem.panenId,
        queueItem.action,
        queueItem.payload,
        queueItem.priority,
        queueItem.createdAt,
        queueItem.retryCount,
        queueItem.maxRetries,
        queueItem.status,
      ]
    );
  }

  async getPendingSyncQueue(): Promise<PanenSyncQueue[]> {
    const result = await executeQuery(
      `SELECT * FROM panen_sync_queue 
       WHERE status IN ('PENDING', 'FAILED') AND retry_count < max_retries
       ORDER BY priority DESC, created_at ASC
       LIMIT 10`,
      []
    );

    return result.rows._array.map(row => ({
      id: row.id,
      panenId: row.panen_id,
      action: row.action,
      payload: row.payload,
      priority: row.priority,
      createdAt: row.created_at,
      scheduledAt: row.scheduled_at,
      retryCount: row.retry_count,
      maxRetries: row.max_retries,
      lastError: row.last_error,
      status: row.status,
    }));
  }

  async updateSyncQueueItem(id: string, updates: Partial<PanenSyncQueue>): Promise<void> {
    const updateFields = Object.keys(updates)
      .map(key => `${this.camelToSnake(key)} = ?`)
      .join(', ');

    const updateValues = Object.values(updates);

    await executeQuery(
      `UPDATE panen_sync_queue SET ${updateFields} WHERE id = ?`,
      [...updateValues, id]
    );
  }

  async deleteSyncQueueItem(id: string): Promise<void> {
    await executeQuery('DELETE FROM panen_sync_queue WHERE id = ?', [id]);
  }

  // Conflict management
  async createConflict(conflict: Omit<PanenConflict, 'id' | 'createdAt'>): Promise<void> {
    const conflictRecord: PanenConflict = {
      ...conflict,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
    };

    await executeQuery(
      `INSERT INTO panen_conflicts 
       (id, panen_id, local_data, server_data, conflict_type, conflict_fields, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        conflictRecord.id,
        conflictRecord.panenId,
        conflictRecord.localData,
        conflictRecord.serverData,
        conflictRecord.conflictType,
        conflictRecord.conflictFields,
        conflictRecord.createdAt,
      ]
    );
  }

  async getUnresolvedConflicts(): Promise<PanenConflict[]> {
    const result = await executeQuery(
      'SELECT * FROM panen_conflicts WHERE resolved_at IS NULL ORDER BY created_at ASC',
      []
    );

    return result.rows._array.map(row => ({
      id: row.id,
      panenId: row.panen_id,
      localData: row.local_data,
      serverData: row.server_data,
      conflictType: row.conflict_type,
      conflictFields: row.conflict_fields,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
      resolution: row.resolution,
      resolvedBy: row.resolved_by,
    }));
  }

  async resolveConflict(id: string, resolution: PanenConflict['resolution'], resolvedBy: string): Promise<void> {
    await executeQuery(
      `UPDATE panen_conflicts 
       SET resolution = ?, resolved_by = ?, resolved_at = ?
       WHERE id = ?`,
      [resolution, resolvedBy, new Date().toISOString(), id]
    );
  }

  // Utility methods
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private camelToSnake(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }

  // Statistics and reporting
  async getPanenStatistics(mandorId: string, dateFrom?: string, dateTo?: string): Promise<{
    totalPanen: number;
    totalTbs: number;
    totalWeight: number;
    pendingSync: number;
    approved: number;
    rejected: number;
  }> {
    let query = `
      SELECT 
        COUNT(*) as total_panen,
        SUM(total_tbs) as total_tbs,
        SUM(total_weight) as total_weight,
        SUM(CASE WHEN sync_status IN ('PENDING', 'FAILED') THEN 1 ELSE 0 END) as pending_sync,
        SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) as rejected
      FROM local_panen 
      WHERE mandor_id = ?
    `;

    const params: any[] = [mandorId];

    if (dateFrom) {
      query += ' AND harvest_date >= ?';
      params.push(dateFrom);
    }

    if (dateTo) {
      query += ' AND harvest_date <= ?';
      params.push(dateTo);
    }

    const result = await executeQuery(query, params);
    const row = result.rows._array[0];

    return {
      totalPanen: row.total_panen || 0,
      totalTbs: row.total_tbs || 0,
      totalWeight: row.total_weight || 0,
      pendingSync: row.pending_sync || 0,
      approved: row.approved || 0,
      rejected: row.rejected || 0,
    };
  }
}