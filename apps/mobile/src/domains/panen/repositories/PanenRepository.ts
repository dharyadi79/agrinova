/**
 * Domain Repository: Panen Repository Interface
 * Defines the contract for panen data access operations
 */

import { PanenEntity, PanenCreateRequest, PanenUpdateRequest, PanenApprovalRequest, PanenSummary } from '../entities/PanenEntity';

export interface PanenRepository {
  // Basic CRUD Operations
  create(panen: PanenCreateRequest, userId: string, deviceId: string): Promise<PanenEntity>;
  findById(id: string): Promise<PanenEntity | null>;
  findAll(filters?: PanenFilters): Promise<PanenEntity[]>;
  update(panen: PanenUpdateRequest, userId: string): Promise<PanenEntity>;
  delete(id: string): Promise<void>;

  // Approval Operations
  approve(request: PanenApprovalRequest): Promise<PanenEntity>;
  reject(request: PanenApprovalRequest): Promise<PanenEntity>;

  // Query Operations
  findByMandor(mandorId: string, filters?: PanenFilters): Promise<PanenEntity[]>;
  findByStatus(status: PanenEntity['status'], filters?: PanenFilters): Promise<PanenEntity[]>;
  findByDateRange(startDate: string, endDate: string, filters?: PanenFilters): Promise<PanenEntity[]>;
  findByLocation(companyId: string, estateId?: string, divisiId?: string, blokId?: string): Promise<PanenEntity[]>;

  // Sync Operations
  findUnsyncedEntries(): Promise<PanenEntity[]>;
  markAsSynced(id: string, syncedAt: string): Promise<void>;
  findConflictedEntries(): Promise<PanenEntity[]>;
  resolveConflict(id: string, resolvedEntity: PanenEntity): Promise<void>;

  // Analytics
  getSummary(filters?: PanenFilters): Promise<PanenSummary>;
  getDailySummary(date: string, mandorId?: string): Promise<PanenSummary>;
  getWeeklySummary(startDate: string, mandorId?: string): Promise<PanenSummary>;
  getMonthlySummary(year: number, month: number, mandorId?: string): Promise<PanenSummary>;

  // Offline-specific Operations
  createOffline(panen: PanenCreateRequest, userId: string, deviceId: string): Promise<PanenEntity>;
  updateOffline(panen: PanenUpdateRequest, userId: string): Promise<PanenEntity>;
  approveOffline(request: PanenApprovalRequest): Promise<PanenEntity>;
  findPendingOfflineActions(): Promise<OfflinePanenAction[]>;
}

export interface PanenFilters {
  companyId?: string;
  estateId?: string;
  divisiId?: string;
  blokId?: string;
  mandorId?: string;
  status?: PanenEntity['status'];
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'tanggalPanen' | 'createdAt' | 'updatedAt';
  sortOrder?: 'ASC' | 'DESC';
  includeDeleted?: boolean;
}

export interface OfflinePanenAction {
  id: string;
  type: 'CREATE' | 'UPDATE' | 'APPROVE' | 'REJECT';
  panenId: string;
  payload: any;
  createdAt: string;
  userId: string;
  deviceId: string;
  retryCount: number;
  lastError?: string;
}

export interface PanenRepositoryImpl extends PanenRepository {
  // Additional implementation-specific methods
  initializeDatabase(): Promise<void>;
  closeDatabase(): Promise<void>;
  runMigrations(): Promise<void>;
  clearCache(): Promise<void>;
}