import { executeQuery } from '../database';
import {
  LocalCompany,
  LocalEstate,
  LocalDivisi,
  LocalBlok,
  LocalEmployee,
  MasterDataSyncQueue,
  MasterDataSyncMetadata,
  CompanyHierarchy,
  UserAccess,
  transformToLocalCompany,
  transformToLocalEstate,
  transformToLocalDivisi,
  transformToLocalBlok,
  transformToLocalEmployee,
  transformCompanyToDatabaseRow,
  transformEstateToDatabaseRow,
  transformDivisiToDatabaseRow,
  transformBlokToDatabaseRow,
  transformEmployeeToDatabaseRow,
  CREATE_MASTER_DATA_TABLES_SQL,
} from '../models/masterDataModels';

export class MasterDataRepository {
  private static instance: MasterDataRepository;

  private constructor() {}

  static getInstance(): MasterDataRepository {
    if (!MasterDataRepository.instance) {
      MasterDataRepository.instance = new MasterDataRepository();
    }
    return MasterDataRepository.instance;
  }

  async initializeTables(): Promise<void> {
    try {
      await executeQuery(CREATE_MASTER_DATA_TABLES_SQL);
      console.log('Master data tables initialized successfully');
    } catch (error) {
      console.error('Failed to initialize master data tables:', error);
      throw error;
    }
  }

  // =================== COMPANIES ===================

  async createCompany(company: LocalCompany): Promise<void> {
    const dbRow = transformCompanyToDatabaseRow(company);
    const fields = Object.keys(dbRow).join(', ');
    const placeholders = Object.keys(dbRow).map(() => '?').join(', ');
    const values = Object.values(dbRow);

    await executeQuery(
      `INSERT OR REPLACE INTO local_companies (${fields}) VALUES (${placeholders})`,
      values
    );
  }

  async getCompanyById(id: string): Promise<LocalCompany | null> {
    const result = await executeQuery('SELECT * FROM local_companies WHERE id = ?', [id]);
    
    if (result.rows.length === 0) {
      return null;
    }

    return transformToLocalCompany(result.rows._array[0]);
  }

  async getAllCompanies(): Promise<LocalCompany[]> {
    const result = await executeQuery(
      'SELECT * FROM local_companies WHERE is_active = 1 ORDER BY name ASC'
    );

    return result.rows._array.map(transformToLocalCompany);
  }

  async updateCompany(id: string, updates: Partial<LocalCompany>): Promise<void> {
    const updateData = { ...updates, updatedAt: new Date().toISOString() };
    const updateFields = Object.keys(updateData)
      .filter(key => updateData[key] !== undefined)
      .map(key => `${this.camelToSnake(key)} = ?`)
      .join(', ');

    const updateValues = Object.keys(updateData)
      .filter(key => updateData[key] !== undefined)
      .map(key => updateData[key]);

    await executeQuery(
      `UPDATE local_companies SET ${updateFields} WHERE id = ?`,
      [...updateValues, id]
    );
  }

  // =================== ESTATES ===================

  async createEstate(estate: LocalEstate): Promise<void> {
    const dbRow = transformEstateToDatabaseRow(estate);
    const fields = Object.keys(dbRow).join(', ');
    const placeholders = Object.keys(dbRow).map(() => '?').join(', ');
    const values = Object.values(dbRow);

    await executeQuery(
      `INSERT OR REPLACE INTO local_estates (${fields}) VALUES (${placeholders})`,
      values
    );
  }

  async getEstateById(id: string): Promise<LocalEstate | null> {
    const result = await executeQuery('SELECT * FROM local_estates WHERE id = ?', [id]);
    
    if (result.rows.length === 0) {
      return null;
    }

    return transformToLocalEstate(result.rows._array[0]);
  }

  async getEstatesByCompany(companyId: string): Promise<LocalEstate[]> {
    const result = await executeQuery(
      'SELECT * FROM local_estates WHERE company_id = ? AND is_active = 1 ORDER BY name ASC',
      [companyId]
    );

    return result.rows._array.map(transformToLocalEstate);
  }

  async getEstatesByUser(userId: string): Promise<LocalEstate[]> {
    const result = await executeQuery(`
      SELECT DISTINCT e.* FROM local_estates e
      INNER JOIN user_access ua ON e.id = ua.estate_id OR ua.has_full_access = 1
      WHERE ua.user_id = ? AND e.is_active = 1
      ORDER BY e.name ASC
    `, [userId]);

    return result.rows._array.map(transformToLocalEstate);
  }

  // =================== DIVISI ===================

  async createDivisi(divisi: LocalDivisi): Promise<void> {
    const dbRow = transformDivisiToDatabaseRow(divisi);
    const fields = Object.keys(dbRow).join(', ');
    const placeholders = Object.keys(dbRow).map(() => '?').join(', ');
    const values = Object.values(dbRow);

    await executeQuery(
      `INSERT OR REPLACE INTO local_divisi (${fields}) VALUES (${placeholders})`,
      values
    );
  }

  async getDivisiById(id: string): Promise<LocalDivisi | null> {
    const result = await executeQuery('SELECT * FROM local_divisi WHERE id = ?', [id]);
    
    if (result.rows.length === 0) {
      return null;
    }

    return transformToLocalDivisi(result.rows._array[0]);
  }

  async getDivisiByEstate(estateId: string): Promise<LocalDivisi[]> {
    const result = await executeQuery(
      'SELECT * FROM local_divisi WHERE estate_id = ? AND is_active = 1 ORDER BY name ASC',
      [estateId]
    );

    return result.rows._array.map(transformToLocalDivisi);
  }

  async getDivisiByUser(userId: string): Promise<LocalDivisi[]> {
    const result = await executeQuery(`
      SELECT DISTINCT d.* FROM local_divisi d
      INNER JOIN user_access ua ON d.id = ua.divisi_id OR ua.has_full_access = 1
      WHERE ua.user_id = ? AND d.is_active = 1
      ORDER BY d.name ASC
    `, [userId]);

    return result.rows._array.map(transformToLocalDivisi);
  }

  // =================== BLOK ===================

  async createBlok(blok: LocalBlok): Promise<void> {
    const dbRow = transformBlokToDatabaseRow(blok);
    const fields = Object.keys(dbRow).join(', ');
    const placeholders = Object.keys(dbRow).map(() => '?').join(', ');
    const values = Object.values(dbRow);

    await executeQuery(
      `INSERT OR REPLACE INTO local_blok (${fields}) VALUES (${placeholders})`,
      values
    );
  }

  async getBlokById(id: string): Promise<LocalBlok | null> {
    const result = await executeQuery('SELECT * FROM local_blok WHERE id = ?', [id]);
    
    if (result.rows.length === 0) {
      return null;
    }

    return transformToLocalBlok(result.rows._array[0]);
  }

  async getBlokByDivisi(divisiId: string): Promise<LocalBlok[]> {
    const result = await executeQuery(
      'SELECT * FROM local_blok WHERE divisi_id = ? AND is_active = 1 ORDER BY name ASC',
      [divisiId]
    );

    return result.rows._array.map(transformToLocalBlok);
  }

  async getBlokByEstate(estateId: string): Promise<LocalBlok[]> {
    const result = await executeQuery(
      'SELECT * FROM local_blok WHERE estate_id = ? AND is_active = 1 ORDER BY name ASC',
      [estateId]
    );

    return result.rows._array.map(transformToLocalBlok);
  }

  async getBlokByUser(userId: string): Promise<LocalBlok[]> {
    const result = await executeQuery(`
      SELECT DISTINCT b.* FROM local_blok b
      INNER JOIN user_access ua ON 
        b.divisi_id = ua.divisi_id OR 
        b.estate_id = ua.estate_id OR 
        ua.has_full_access = 1
      WHERE ua.user_id = ? AND b.is_active = 1
      ORDER BY b.name ASC
    `, [userId]);

    return result.rows._array.map(transformToLocalBlok);
  }

  // =================== EMPLOYEES ===================

  async createEmployee(employee: LocalEmployee): Promise<void> {
    const dbRow = transformEmployeeToDatabaseRow(employee);
    const fields = Object.keys(dbRow).join(', ');
    const placeholders = Object.keys(dbRow).map(() => '?').join(', ');
    const values = Object.values(dbRow);

    await executeQuery(
      `INSERT OR REPLACE INTO local_employees (${fields}) VALUES (${placeholders})`,
      values
    );
  }

  async getEmployeeById(id: string): Promise<LocalEmployee | null> {
    const result = await executeQuery('SELECT * FROM local_employees WHERE id = ?', [id]);
    
    if (result.rows.length === 0) {
      return null;
    }

    return transformToLocalEmployee(result.rows._array[0]);
  }

  async getEmployeesByCompany(companyId: string): Promise<LocalEmployee[]> {
    const result = await executeQuery(
      'SELECT * FROM local_employees WHERE company_id = ? AND is_active = 1 ORDER BY full_name ASC',
      [companyId]
    );

    return result.rows._array.map(transformToLocalEmployee);
  }

  async searchEmployees(companyId: string, searchTerm: string): Promise<LocalEmployee[]> {
    const result = await executeQuery(`
      SELECT * FROM local_employees 
      WHERE company_id = ? AND is_active = 1 
      AND (full_name LIKE ? OR employee_id LIKE ?)
      ORDER BY full_name ASC
      LIMIT 50
    `, [companyId, `%${searchTerm}%`, `%${searchTerm}%`]);

    return result.rows._array.map(transformToLocalEmployee);
  }

  // =================== HIERARCHICAL DATA ===================

  async getCompanyHierarchy(companyId: string, userId?: string): Promise<CompanyHierarchy | null> {
    const company = await this.getCompanyById(companyId);
    if (!company) return null;

    let estates: LocalEstate[];
    if (userId) {
      // Filter estates based on user access
      estates = await this.getEstatesByUser(userId);
      estates = estates.filter(e => e.companyId === companyId);
    } else {
      estates = await this.getEstatesByCompany(companyId);
    }

    const hierarchy: CompanyHierarchy = {
      company,
      estates: [],
    };

    for (const estate of estates) {
      let divisiList: LocalDivisi[];
      if (userId) {
        divisiList = await this.getDivisiByUser(userId);
        divisiList = divisiList.filter(d => d.estateId === estate.id);
      } else {
        divisiList = await this.getDivisiByEstate(estate.id);
      }

      const estateData = {
        estate,
        divisi: [],
      };

      for (const divisi of divisiList) {
        let blokList: LocalBlok[];
        if (userId) {
          blokList = await this.getBlokByUser(userId);
          blokList = blokList.filter(b => b.divisiId === divisi.id);
        } else {
          blokList = await this.getBlokByDivisi(divisi.id);
        }

        estateData.divisi.push({
          divisi,
          blok: blokList,
        });
      }

      hierarchy.estates.push(estateData);
    }

    return hierarchy;
  }

  async getAvailableBlokForUser(userId: string): Promise<LocalBlok[]> {
    return this.getBlokByUser(userId);
  }

  // =================== USER ACCESS MANAGEMENT ===================

  async setUserAccess(userAccess: UserAccess): Promise<void> {
    // Clear existing access for this user
    await executeQuery('DELETE FROM user_access WHERE user_id = ?', [userAccess.userId]);

    // Add company access
    await executeQuery(`
      INSERT INTO user_access (id, user_id, company_id, has_full_access, created_at)
      VALUES (?, ?, ?, ?, ?)
    `, [
      this.generateId(),
      userAccess.userId,
      userAccess.companyId,
      userAccess.hasFullAccess ? 1 : 0,
      new Date().toISOString(),
    ]);

    // Add estate-specific access
    for (const estateId of userAccess.estateIds) {
      await executeQuery(`
        INSERT INTO user_access (id, user_id, company_id, estate_id, has_full_access, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        this.generateId(),
        userAccess.userId,
        userAccess.companyId,
        estateId,
        0,
        new Date().toISOString(),
      ]);
    }

    // Add divisi-specific access
    for (const divisiId of userAccess.divisiIds) {
      await executeQuery(`
        INSERT INTO user_access (id, user_id, company_id, divisi_id, has_full_access, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        this.generateId(),
        userAccess.userId,
        userAccess.companyId,
        divisiId,
        0,
        new Date().toISOString(),
      ]);
    }
  }

  async getUserAccess(userId: string): Promise<UserAccess | null> {
    const result = await executeQuery(`
      SELECT company_id, estate_id, divisi_id, has_full_access
      FROM user_access 
      WHERE user_id = ?
    `, [userId]);

    if (result.rows.length === 0) {
      return null;
    }

    const accessData = result.rows._array;
    const companyAccess = accessData.find(row => row.has_full_access === 1);
    
    return {
      userId,
      companyId: accessData[0].company_id,
      estateIds: accessData
        .filter(row => row.estate_id)
        .map(row => row.estate_id),
      divisiIds: accessData
        .filter(row => row.divisi_id)
        .map(row => row.divisi_id),
      hasFullAccess: Boolean(companyAccess),
    };
  }

  // =================== SYNC QUEUE MANAGEMENT ===================

  async addToSyncQueue(
    tableName: 'companies' | 'estates' | 'divisi' | 'blok' | 'employees',
    recordId: string,
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'SYNC_DOWN',
    payload?: any
  ): Promise<void> {
    const queueItem: MasterDataSyncQueue = {
      id: this.generateId(),
      tableName,
      recordId,
      action,
      payload: payload ? JSON.stringify(payload) : undefined,
      priority: action === 'SYNC_DOWN' ? 1 : 2,
      createdAt: new Date().toISOString(),
      retryCount: 0,
      maxRetries: 3,
      status: 'PENDING',
    };

    await executeQuery(`
      INSERT INTO master_data_sync_queue 
      (id, table_name, record_id, action, payload, priority, created_at, retry_count, max_retries, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      queueItem.id,
      queueItem.tableName,
      queueItem.recordId,
      queueItem.action,
      queueItem.payload,
      queueItem.priority,
      queueItem.createdAt,
      queueItem.retryCount,
      queueItem.maxRetries,
      queueItem.status,
    ]);
  }

  async getPendingSyncQueue(): Promise<MasterDataSyncQueue[]> {
    const result = await executeQuery(`
      SELECT * FROM master_data_sync_queue 
      WHERE status IN ('PENDING', 'FAILED') AND retry_count < max_retries
      ORDER BY priority DESC, created_at ASC
      LIMIT 20
    `);

    return result.rows._array.map(row => ({
      id: row.id,
      tableName: row.table_name,
      recordId: row.record_id,
      action: row.action,
      payload: row.payload,
      priority: row.priority,
      createdAt: row.created_at,
      retryCount: row.retry_count,
      maxRetries: row.max_retries,
      status: row.status,
      lastError: row.last_error,
    }));
  }

  async updateSyncQueueItem(id: string, updates: Partial<MasterDataSyncQueue>): Promise<void> {
    const updateFields = Object.keys(updates)
      .map(key => `${this.camelToSnake(key)} = ?`)
      .join(', ');

    const updateValues = Object.values(updates);

    await executeQuery(
      `UPDATE master_data_sync_queue SET ${updateFields} WHERE id = ?`,
      [...updateValues, id]
    );
  }

  async deleteSyncQueueItem(id: string): Promise<void> {
    await executeQuery('DELETE FROM master_data_sync_queue WHERE id = ?', [id]);
  }

  // =================== SYNC METADATA ===================

  async updateSyncMetadata(metadata: MasterDataSyncMetadata): Promise<void> {
    await executeQuery(`
      INSERT OR REPLACE INTO master_data_sync_metadata 
      (table_name, last_sync_time, total_records, synced_records, failed_records, version)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      metadata.tableName,
      metadata.lastSyncTime,
      metadata.totalRecords,
      metadata.syncedRecords,
      metadata.failedRecords,
      metadata.version,
    ]);
  }

  async getSyncMetadata(tableName: string): Promise<MasterDataSyncMetadata | null> {
    const result = await executeQuery(
      'SELECT * FROM master_data_sync_metadata WHERE table_name = ?',
      [tableName]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows._array[0];
    return {
      tableName: row.table_name,
      lastSyncTime: row.last_sync_time,
      totalRecords: row.total_records,
      syncedRecords: row.synced_records,
      failedRecords: row.failed_records,
      version: row.version,
    };
  }

  // =================== STATISTICS ===================

  async getMasterDataStatistics(): Promise<{
    companies: number;
    estates: number;
    divisi: number;
    blok: number;
    employees: number;
    lastSyncTime?: string;
  }> {
    const queries = [
      'SELECT COUNT(*) as count FROM local_companies WHERE is_active = 1',
      'SELECT COUNT(*) as count FROM local_estates WHERE is_active = 1',
      'SELECT COUNT(*) as count FROM local_divisi WHERE is_active = 1',
      'SELECT COUNT(*) as count FROM local_blok WHERE is_active = 1',
      'SELECT COUNT(*) as count FROM local_employees WHERE is_active = 1',
    ];

    const results = await Promise.all(
      queries.map(query => executeQuery(query))
    );

    // Get latest sync time
    const syncTimeResult = await executeQuery(
      'SELECT MAX(last_sync_time) as last_sync FROM master_data_sync_metadata'
    );

    return {
      companies: results[0].rows._array[0].count,
      estates: results[1].rows._array[0].count,
      divisi: results[2].rows._array[0].count,
      blok: results[3].rows._array[0].count,
      employees: results[4].rows._array[0].count,
      lastSyncTime: syncTimeResult.rows._array[0]?.last_sync,
    };
  }

  // =================== BULK OPERATIONS ===================

  async bulkInsertCompanies(companies: LocalCompany[]): Promise<void> {
    for (const company of companies) {
      await this.createCompany(company);
    }
  }

  async bulkInsertEstates(estates: LocalEstate[]): Promise<void> {
    for (const estate of estates) {
      await this.createEstate(estate);
    }
  }

  async bulkInsertDivisi(divisiList: LocalDivisi[]): Promise<void> {
    for (const divisi of divisiList) {
      await this.createDivisi(divisi);
    }
  }

  async bulkInsertBlok(blokList: LocalBlok[]): Promise<void> {
    for (const blok of blokList) {
      await this.createBlok(blok);
    }
  }

  async bulkInsertEmployees(employees: LocalEmployee[]): Promise<void> {
    for (const employee of employees) {
      await this.createEmployee(employee);
    }
  }

  // =================== UTILITIES ===================

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private camelToSnake(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }

  // =================== CLEANUP ===================

  async clearAllMasterData(): Promise<void> {
    const tables = [
      'local_employees',
      'local_blok',
      'local_divisi',
      'local_estates',
      'local_companies',
      'user_access',
      'master_data_sync_queue',
      'master_data_sync_metadata',
    ];

    for (const table of tables) {
      await executeQuery(`DELETE FROM ${table}`);
    }
  }

  async clearMasterDataForCompany(companyId: string): Promise<void> {
    // Delete in reverse order to respect foreign key constraints
    await executeQuery('DELETE FROM local_employees WHERE company_id = ?', [companyId]);
    await executeQuery('DELETE FROM local_blok WHERE company_id = ?', [companyId]);
    await executeQuery('DELETE FROM local_divisi WHERE company_id = ?', [companyId]);
    await executeQuery('DELETE FROM local_estates WHERE company_id = ?', [companyId]);
    await executeQuery('DELETE FROM local_companies WHERE id = ?', [companyId]);
    await executeQuery('DELETE FROM user_access WHERE company_id = ?', [companyId]);
  }
}