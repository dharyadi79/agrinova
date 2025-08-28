export interface LocalPanen {
  id: string;
  panenNumber?: string;
  blockId: string;
  blockName?: string;
  estateId: string;
  estateName?: string;
  harvestDate: string;
  mandorId: string;
  mandorName?: string;
  shift?: 'PAGI' | 'SIANG' | 'MALAM';
  notes?: string;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'UPLOADED';
  totalEmployees: number;
  totalTbs: number;
  totalWeight: number;
  totalBrondolan: number;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED' | 'CONFLICT';
  syncedAt?: string;
  lastSyncAttempt?: string;
  syncRetryCount: number;
  deviceId?: string;
  clientTimestamp: string;
}

export interface LocalPanenDetail {
  id: string;
  panenId: string;
  employeeId: string;
  employeeName: string;
  employeeNik?: string;
  jenisTbs: 'MENTAH' | 'MATANG' | 'LEWAT_MATANG';
  jumlahTbs: number;
  weight: number;
  brondolan: number;
  createdAt: string;
  updatedAt: string;
  syncStatus: 'PENDING' | 'SYNCED';
}

export interface PanenSyncQueue {
  id: string;
  panenId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  payload: string; // JSON serialized data
  priority: number; // Higher number = higher priority
  createdAt: string;
  scheduledAt?: string;
  retryCount: number;
  maxRetries: number;
  lastError?: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
}

export interface PanenConflict {
  id: string;
  panenId: string;
  localData: string; // JSON serialized local data
  serverData: string; // JSON serialized server data
  conflictType: 'UPDATE_CONFLICT' | 'DELETE_CONFLICT' | 'DUPLICATE';
  conflictFields: string; // JSON array of conflicting field names
  createdAt: string;
  resolvedAt?: string;
  resolution?: 'KEEP_LOCAL' | 'KEEP_SERVER' | 'MERGE' | 'MANUAL';
  resolvedBy?: string;
}

// Create table SQL statements
export const CREATE_PANEN_TABLES_SQL = `
  -- Panen main table
  CREATE TABLE IF NOT EXISTS local_panen (
    id TEXT PRIMARY KEY,
    panen_number TEXT,
    block_id TEXT NOT NULL,
    block_name TEXT,
    estate_id TEXT NOT NULL,
    estate_name TEXT,
    harvest_date TEXT NOT NULL,
    mandor_id TEXT NOT NULL,
    mandor_name TEXT,
    shift TEXT,
    notes TEXT,
    status TEXT DEFAULT 'DRAFT',
    total_employees INTEGER DEFAULT 0,
    total_tbs INTEGER DEFAULT 0,
    total_weight REAL DEFAULT 0,
    total_brondolan REAL DEFAULT 0,
    rejection_reason TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'PENDING',
    synced_at TEXT,
    last_sync_attempt TEXT,
    sync_retry_count INTEGER DEFAULT 0,
    device_id TEXT,
    client_timestamp TEXT NOT NULL
  );

  -- Panen detail table
  CREATE TABLE IF NOT EXISTS local_panen_detail (
    id TEXT PRIMARY KEY,
    panen_id TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    employee_name TEXT NOT NULL,
    employee_nik TEXT,
    jenis_tbs TEXT NOT NULL,
    jumlah_tbs INTEGER NOT NULL,
    weight REAL NOT NULL,
    brondolan REAL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'PENDING',
    FOREIGN KEY (panen_id) REFERENCES local_panen (id) ON DELETE CASCADE
  );

  -- Sync queue table
  CREATE TABLE IF NOT EXISTS panen_sync_queue (
    id TEXT PRIMARY KEY,
    panen_id TEXT NOT NULL,
    action TEXT NOT NULL,
    payload TEXT NOT NULL,
    priority INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    scheduled_at TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    last_error TEXT,
    status TEXT DEFAULT 'PENDING'
  );

  -- Conflict resolution table
  CREATE TABLE IF NOT EXISTS panen_conflicts (
    id TEXT PRIMARY KEY,
    panen_id TEXT NOT NULL,
    local_data TEXT NOT NULL,
    server_data TEXT NOT NULL,
    conflict_type TEXT NOT NULL,
    conflict_fields TEXT NOT NULL,
    created_at TEXT NOT NULL,
    resolved_at TEXT,
    resolution TEXT,
    resolved_by TEXT
  );

  -- Indexes for performance
  CREATE INDEX IF NOT EXISTS idx_local_panen_mandor ON local_panen(mandor_id);
  CREATE INDEX IF NOT EXISTS idx_local_panen_block ON local_panen(block_id);
  CREATE INDEX IF NOT EXISTS idx_local_panen_date ON local_panen(harvest_date);
  CREATE INDEX IF NOT EXISTS idx_local_panen_status ON local_panen(status);
  CREATE INDEX IF NOT EXISTS idx_local_panen_sync_status ON local_panen(sync_status);
  CREATE INDEX IF NOT EXISTS idx_local_panen_detail_panen ON local_panen_detail(panen_id);
  CREATE INDEX IF NOT EXISTS idx_panen_sync_queue_status ON panen_sync_queue(status);
  CREATE INDEX IF NOT EXISTS idx_panen_sync_queue_priority ON panen_sync_queue(priority DESC);
  CREATE INDEX IF NOT EXISTS idx_panen_conflicts_panen ON panen_conflicts(panen_id);
`;

// Helper functions for data transformation
export const transformToLocalPanen = (data: any): LocalPanen => ({
  id: data.id || data.panen_id,
  panenNumber: data.panen_number || data.panenNumber,
  blockId: data.block_id || data.blockId,
  blockName: data.block_name || data.blockName,
  estateId: data.estate_id || data.estateId,
  estateName: data.estate_name || data.estateName,
  harvestDate: data.harvest_date || data.harvestDate,
  mandorId: data.mandor_id || data.mandorId,
  mandorName: data.mandor_name || data.mandorName,
  shift: data.shift,
  notes: data.notes,
  status: data.status || 'DRAFT',
  totalEmployees: data.total_employees || data.totalEmployees || 0,
  totalTbs: data.total_tbs || data.totalTbs || 0,
  totalWeight: data.total_weight || data.totalWeight || 0,
  totalBrondolan: data.total_brondolan || data.totalBrondolan || 0,
  rejectionReason: data.rejection_reason || data.rejectionReason,
  createdAt: data.created_at || data.createdAt,
  updatedAt: data.updated_at || data.updatedAt,
  syncStatus: data.sync_status || data.syncStatus || 'PENDING',
  syncedAt: data.synced_at || data.syncedAt,
  lastSyncAttempt: data.last_sync_attempt || data.lastSyncAttempt,
  syncRetryCount: data.sync_retry_count || data.syncRetryCount || 0,
  deviceId: data.device_id || data.deviceId,
  clientTimestamp: data.client_timestamp || data.clientTimestamp,
});

export const transformToLocalPanenDetail = (data: any): LocalPanenDetail => ({
  id: data.id,
  panenId: data.panen_id || data.panenId,
  employeeId: data.employee_id || data.employeeId,
  employeeName: data.employee_name || data.employeeName,
  employeeNik: data.employee_nik || data.employeeNik,
  jenisTbs: data.jenis_tbs || data.jenisTbs,
  jumlahTbs: data.jumlah_tbs || data.jumlahTbs,
  weight: data.weight,
  brondolan: data.brondolan || 0,
  createdAt: data.created_at || data.createdAt,
  updatedAt: data.updated_at || data.updatedAt,
  syncStatus: data.sync_status || data.syncStatus || 'PENDING',
});

export const transformToDatabaseRow = (panen: LocalPanen) => ({
  id: panen.id,
  panen_number: panen.panenNumber,
  block_id: panen.blockId,
  block_name: panen.blockName,
  estate_id: panen.estateId,
  estate_name: panen.estateName,
  harvest_date: panen.harvestDate,
  mandor_id: panen.mandorId,
  mandor_name: panen.mandorName,
  shift: panen.shift,
  notes: panen.notes,
  status: panen.status,
  total_employees: panen.totalEmployees,
  total_tbs: panen.totalTbs,
  total_weight: panen.totalWeight,
  total_brondolan: panen.totalBrondolan,
  rejection_reason: panen.rejectionReason,
  created_at: panen.createdAt,
  updated_at: panen.updatedAt,
  sync_status: panen.syncStatus,
  synced_at: panen.syncedAt,
  last_sync_attempt: panen.lastSyncAttempt,
  sync_retry_count: panen.syncRetryCount,
  device_id: panen.deviceId,
  client_timestamp: panen.clientTimestamp,
});

export const transformDetailToDatabaseRow = (detail: LocalPanenDetail) => ({
  id: detail.id,
  panen_id: detail.panenId,
  employee_id: detail.employeeId,
  employee_name: detail.employeeName,
  employee_nik: detail.employeeNik,
  jenis_tbs: detail.jenisTbs,
  jumlah_tbs: detail.jumlahTbs,
  weight: detail.weight,
  brondolan: detail.brondolan,
  created_at: detail.createdAt,
  updated_at: detail.updatedAt,
  sync_status: detail.syncStatus,
});