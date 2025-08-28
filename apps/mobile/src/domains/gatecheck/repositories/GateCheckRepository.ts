/**
 * Domain Repository: GateCheck Repository Interface
 * Defines the contract for gate check data access operations
 */

import { GateCheckEntity, GateCheckCreateRequest, GateCheckUpdateRequest, GateCheckValidationRequest, GateCheckSummary, TruckInfo, GateInfo, DeliveryOrder } from '../entities/GateCheckEntity';

export interface GateCheckRepository {
  // Basic CRUD Operations
  create(gateCheck: GateCheckCreateRequest, userId: string, deviceId: string): Promise<GateCheckEntity>;
  findById(id: string): Promise<GateCheckEntity | null>;
  findAll(filters?: GateCheckFilters): Promise<GateCheckEntity[]>;
  update(gateCheck: GateCheckUpdateRequest, userId: string): Promise<GateCheckEntity>;
  delete(id: string): Promise<void>;

  // Entry/Exit Operations
  recordEntry(gateCheck: GateCheckCreateRequest, userId: string, deviceId: string): Promise<GateCheckEntity>;
  recordExit(truckId: string, exitTime: string, userId: string): Promise<GateCheckEntity>;
  findActiveEntries(gateId?: string): Promise<GateCheckEntity[]>; // Trucks that entered but not exited

  // Validation Operations
  validate(request: GateCheckValidationRequest): Promise<GateCheckEntity>;
  invalidate(request: GateCheckValidationRequest): Promise<GateCheckEntity>;
  crossReferenceWithPanen(gateCheckId: string): Promise<{ matches: boolean; discrepancies: string[] }>;

  // Query Operations
  findByTruck(nomorPolisi: string, filters?: GateCheckFilters): Promise<GateCheckEntity[]>;
  findBySupir(supirNama: string, filters?: GateCheckFilters): Promise<GateCheckEntity[]>;
  findByGate(gateId: string, filters?: GateCheckFilters): Promise<GateCheckEntity[]>;
  findByStatus(status: GateCheckEntity['status'], filters?: GateCheckFilters): Promise<GateCheckEntity[]>;
  findByDateRange(startDate: string, endDate: string, filters?: GateCheckFilters): Promise<GateCheckEntity[]>;
  findByDO(nomorDO: string): Promise<GateCheckEntity[]>;
  findDiscrepancies(filters?: GateCheckFilters): Promise<GateCheckEntity[]>; // Entries with data mismatches

  // Sync Operations
  findUnsyncedEntries(): Promise<GateCheckEntity[]>;
  markAsSynced(id: string, syncedAt: string): Promise<void>;
  findConflictedEntries(): Promise<GateCheckEntity[]>;
  resolveConflict(id: string, resolvedEntity: GateCheckEntity): Promise<void>;

  // Analytics
  getSummary(filters?: GateCheckFilters): Promise<GateCheckSummary>;
  getDailySummary(date: string, gateId?: string): Promise<GateCheckSummary>;
  getWeeklySummary(startDate: string, gateId?: string): Promise<GateCheckSummary>;
  getMonthlySummary(year: number, month: number, gateId?: string): Promise<GateCheckSummary>;

  // Master Data Operations
  findTruckInfo(nomorPolisi: string): Promise<TruckInfo | null>;
  saveTruckInfo(truckInfo: TruckInfo): Promise<void>;
  findGateInfo(gateId: string): Promise<GateInfo | null>;
  findDeliveryOrder(nomorDO: string): Promise<DeliveryOrder | null>;

  // Offline-specific Operations
  createOffline(gateCheck: GateCheckCreateRequest, userId: string, deviceId: string): Promise<GateCheckEntity>;
  updateOffline(gateCheck: GateCheckUpdateRequest, userId: string): Promise<GateCheckEntity>;
  validateOffline(request: GateCheckValidationRequest): Promise<GateCheckEntity>;
  findPendingOfflineActions(): Promise<OfflineGateCheckAction[]>;

  // Report Operations
  generateDailyReport(date: string, gateId?: string): Promise<GateCheckDailyReport>;
  generateWeeklyReport(startDate: string, gateId?: string): Promise<GateCheckWeeklyReport>;
  exportData(filters: GateCheckFilters): Promise<GateCheckEntity[]>;
}

export interface GateCheckFilters {
  companyId?: string;
  estateId?: string;
  divisiId?: string;
  blokId?: string;
  gateId?: string;
  nomorPolisi?: string;
  supirNama?: string;
  nomorDO?: string;
  jenisAktivitas?: 'MASUK' | 'KELUAR';
  jenisMuatan?: 'TBS' | 'CPO' | 'KERNEL' | 'LAINNYA';
  status?: GateCheckEntity['status'];
  startDate?: string;
  endDate?: string;
  isDataMatch?: boolean;
  hasDiscrepancies?: boolean;
  limit?: number;
  offset?: number;
  sortBy?: 'waktuMasuk' | 'waktuKeluar' | 'createdAt' | 'updatedAt';
  sortOrder?: 'ASC' | 'DESC';
  includeDeleted?: boolean;
}

export interface OfflineGateCheckAction {
  id: string;
  type: 'CREATE' | 'UPDATE' | 'VALIDATE' | 'INVALIDATE' | 'RECORD_EXIT';
  gateCheckId: string;
  payload: any;
  createdAt: string;
  userId: string;
  deviceId: string;
  gateId: string;
  retryCount: number;
  lastError?: string;
}

export interface GateCheckDailyReport {
  date: string;
  gateId?: string;
  gateName?: string;
  summary: GateCheckSummary;
  entries: GateCheckEntity[];
  discrepancies: {
    count: number;
    details: Array<{
      gateCheckId: string;
      nomorPolisi: string;
      discrepancies: string[];
    }>;
  };
  hourlyDistribution: Array<{
    hour: number;
    truckCount: number;
    totalMuatan: number;
  }>;
}

export interface GateCheckWeeklyReport {
  startDate: string;
  endDate: string;
  gateId?: string;
  gateName?: string;
  summary: GateCheckSummary;
  dailyBreakdown: Array<{
    date: string;
    summary: GateCheckSummary;
  }>;
  trends: {
    averageDaily: number;
    peakDay: string;
    peakDayCount: number;
  };
  discrepancyAnalysis: {
    totalDiscrepancies: number;
    commonDiscrepancies: Array<{
      type: string;
      count: number;
    }>;
  };
}

export interface GateCheckRepositoryImpl extends GateCheckRepository {
  // Additional implementation-specific methods
  initializeDatabase(): Promise<void>;
  closeDatabase(): Promise<void>;
  runMigrations(): Promise<void>;
  clearCache(): Promise<void>;
  optimizeQueries(): Promise<void>;
  
  // Real-time Operations
  subscribeToGateActivity(gateId: string, callback: (event: GateCheckEntity) => void): () => void;
  notifyGateActivity(gateCheckId: string, activityType: 'ENTRY' | 'EXIT' | 'VALIDATION'): Promise<void>;
}