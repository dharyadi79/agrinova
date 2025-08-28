export interface LocalCompany {
  id: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  syncStatus: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  syncedAt?: string;
  version: number;
}

export interface LocalEstate {
  id: string;
  companyId: string;
  code: string;
  name: string;
  description?: string;
  location?: string;
  area?: number; // in hectares
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  syncStatus: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  syncedAt?: string;
  version: number;
}

export interface LocalDivisi {
  id: string;
  estateId: string;
  companyId: string; // Denormalized for easier querying
  code: string;
  name: string;
  description?: string;
  area?: number; // in hectares
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  syncStatus: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  syncedAt?: string;
  version: number;
}

export interface LocalBlok {
  id: string;
  divisiId: string;
  estateId: string; // Denormalized for easier querying
  companyId: string; // Denormalized for easier querying
  code: string;
  name: string;
  description?: string;
  area?: number; // in hectares
  plantingYear?: number;
  palmCount?: number;
  varietyType?: string;
  latitude?: number;
  longitude?: number;
  elevation?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  syncStatus: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  syncedAt?: string;
  version: number;
}

export interface LocalEmployee {
  id: string;
  companyId: string;
  employeeId: string; // Employee ID number
  fullName: string;
  position?: string;
  department?: string;
  phone?: string;
  address?: string;
  birthDate?: string;
  hireDate?: string;
  isActive: boolean;
  employeeType: 'PERMANENT' | 'CONTRACT' | 'DAILY' | 'SEASONAL';
  createdAt: string;
  updatedAt: string;
  syncStatus: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  syncedAt?: string;
  version: number;
}

export interface MasterDataSyncQueue {
  id: string;
  tableName: 'companies' | 'estates' | 'divisi' | 'blok' | 'employees';
  recordId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'SYNC_DOWN';
  payload?: string; // JSON serialized data
  priority: number;
  createdAt: string;
  retryCount: number;
  maxRetries: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  lastError?: string;
}

export interface MasterDataSyncMetadata {
  tableName: string;
  lastSyncTime: string;
  totalRecords: number;
  syncedRecords: number;
  failedRecords: number;
  version: number;
}

// Hierarchical data view for easier UI consumption
export interface CompanyHierarchy {
  company: LocalCompany;
  estates: Array<{
    estate: LocalEstate;
    divisi: Array<{
      divisi: LocalDivisi;
      blok: LocalBlok[];
    }>;
  }>;
}

// User access data for filtering
export interface UserAccess {
  userId: string;
  companyId: string;
  estateIds: string[];
  divisiIds: string[];
  hasFullAccess: boolean; // For managers/admins
}

// Create table SQL statements
export const CREATE_MASTER_DATA_TABLES_SQL = `
  -- Companies table
  CREATE TABLE IF NOT EXISTS local_companies (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'SYNCED',
    synced_at TEXT,
    version INTEGER DEFAULT 1
  );

  -- Estates table
  CREATE TABLE IF NOT EXISTS local_estates (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    location TEXT,
    area REAL,
    is_active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'SYNCED',
    synced_at TEXT,
    version INTEGER DEFAULT 1,
    FOREIGN KEY (company_id) REFERENCES local_companies (id) ON DELETE CASCADE,
    UNIQUE(company_id, code)
  );

  -- Divisi table
  CREATE TABLE IF NOT EXISTS local_divisi (
    id TEXT PRIMARY KEY,
    estate_id TEXT NOT NULL,
    company_id TEXT NOT NULL,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    area REAL,
    is_active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'SYNCED',
    synced_at TEXT,
    version INTEGER DEFAULT 1,
    FOREIGN KEY (estate_id) REFERENCES local_estates (id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES local_companies (id) ON DELETE CASCADE,
    UNIQUE(estate_id, code)
  );

  -- Blok table
  CREATE TABLE IF NOT EXISTS local_blok (
    id TEXT PRIMARY KEY,
    divisi_id TEXT NOT NULL,
    estate_id TEXT NOT NULL,
    company_id TEXT NOT NULL,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    area REAL,
    planting_year INTEGER,
    palm_count INTEGER,
    variety_type TEXT,
    latitude REAL,
    longitude REAL,
    elevation REAL,
    is_active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'SYNCED',
    synced_at TEXT,
    version INTEGER DEFAULT 1,
    FOREIGN KEY (divisi_id) REFERENCES local_divisi (id) ON DELETE CASCADE,
    FOREIGN KEY (estate_id) REFERENCES local_estates (id) ON DELETE CASCADE,
    FOREIGN KEY (company_id) REFERENCES local_companies (id) ON DELETE CASCADE,
    UNIQUE(divisi_id, code)
  );

  -- Employees table
  CREATE TABLE IF NOT EXISTS local_employees (
    id TEXT PRIMARY KEY,
    company_id TEXT NOT NULL,
    employee_id TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    position TEXT,
    department TEXT,
    phone TEXT,
    address TEXT,
    birth_date TEXT,
    hire_date TEXT,
    is_active INTEGER DEFAULT 1,
    employee_type TEXT DEFAULT 'PERMANENT',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sync_status TEXT DEFAULT 'SYNCED',
    synced_at TEXT,
    version INTEGER DEFAULT 1,
    FOREIGN KEY (company_id) REFERENCES local_companies (id) ON DELETE CASCADE
  );

  -- User access table for filtering data
  CREATE TABLE IF NOT EXISTS user_access (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    company_id TEXT NOT NULL,
    estate_id TEXT,
    divisi_id TEXT,
    has_full_access INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (company_id) REFERENCES local_companies (id) ON DELETE CASCADE,
    FOREIGN KEY (estate_id) REFERENCES local_estates (id) ON DELETE CASCADE,
    FOREIGN KEY (divisi_id) REFERENCES local_divisi (id) ON DELETE CASCADE
  );

  -- Master data sync queue
  CREATE TABLE IF NOT EXISTS master_data_sync_queue (
    id TEXT PRIMARY KEY,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT NOT NULL,
    payload TEXT,
    priority INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    status TEXT DEFAULT 'PENDING',
    last_error TEXT
  );

  -- Sync metadata
  CREATE TABLE IF NOT EXISTS master_data_sync_metadata (
    table_name TEXT PRIMARY KEY,
    last_sync_time TEXT NOT NULL,
    total_records INTEGER DEFAULT 0,
    synced_records INTEGER DEFAULT 0,
    failed_records INTEGER DEFAULT 0,
    version INTEGER DEFAULT 1
  );

  -- Indexes for performance
  CREATE INDEX IF NOT EXISTS idx_local_companies_code ON local_companies(code);
  CREATE INDEX IF NOT EXISTS idx_local_companies_active ON local_companies(is_active);
  CREATE INDEX IF NOT EXISTS idx_local_estates_company ON local_estates(company_id);
  CREATE INDEX IF NOT EXISTS idx_local_estates_active ON local_estates(is_active);
  CREATE INDEX IF NOT EXISTS idx_local_divisi_estate ON local_divisi(estate_id);
  CREATE INDEX IF NOT EXISTS idx_local_divisi_company ON local_divisi(company_id);
  CREATE INDEX IF NOT EXISTS idx_local_divisi_active ON local_divisi(is_active);
  CREATE INDEX IF NOT EXISTS idx_local_blok_divisi ON local_blok(divisi_id);
  CREATE INDEX IF NOT EXISTS idx_local_blok_estate ON local_blok(estate_id);
  CREATE INDEX IF NOT EXISTS idx_local_blok_company ON local_blok(company_id);
  CREATE INDEX IF NOT EXISTS idx_local_blok_active ON local_blok(is_active);
  CREATE INDEX IF NOT EXISTS idx_local_employees_company ON local_employees(company_id);
  CREATE INDEX IF NOT EXISTS idx_local_employees_employee_id ON local_employees(employee_id);
  CREATE INDEX IF NOT EXISTS idx_local_employees_active ON local_employees(is_active);
  CREATE INDEX IF NOT EXISTS idx_user_access_user ON user_access(user_id);
  CREATE INDEX IF NOT EXISTS idx_user_access_company ON user_access(company_id);
  CREATE INDEX IF NOT EXISTS idx_master_sync_queue_status ON master_data_sync_queue(status);
  CREATE INDEX IF NOT EXISTS idx_master_sync_queue_table ON master_data_sync_queue(table_name);
`;

// Transform functions between different formats
export const transformToLocalCompany = (data: any): LocalCompany => ({
  id: data.id,
  code: data.code,
  name: data.name,
  description: data.description,
  isActive: Boolean(data.is_active ?? data.isActive ?? true),
  createdAt: data.created_at || data.createdAt,
  updatedAt: data.updated_at || data.updatedAt,
  syncStatus: data.sync_status || data.syncStatus || 'SYNCED',
  syncedAt: data.synced_at || data.syncedAt,
  version: data.version || 1,
});

export const transformToLocalEstate = (data: any): LocalEstate => ({
  id: data.id,
  companyId: data.company_id || data.companyId,
  code: data.code,
  name: data.name,
  description: data.description,
  location: data.location,
  area: data.area,
  isActive: Boolean(data.is_active ?? data.isActive ?? true),
  createdAt: data.created_at || data.createdAt,
  updatedAt: data.updated_at || data.updatedAt,
  syncStatus: data.sync_status || data.syncStatus || 'SYNCED',
  syncedAt: data.synced_at || data.syncedAt,
  version: data.version || 1,
});

export const transformToLocalDivisi = (data: any): LocalDivisi => ({
  id: data.id,
  estateId: data.estate_id || data.estateId,
  companyId: data.company_id || data.companyId,
  code: data.code,
  name: data.name,
  description: data.description,
  area: data.area,
  isActive: Boolean(data.is_active ?? data.isActive ?? true),
  createdAt: data.created_at || data.createdAt,
  updatedAt: data.updated_at || data.updatedAt,
  syncStatus: data.sync_status || data.syncStatus || 'SYNCED',
  syncedAt: data.synced_at || data.syncedAt,
  version: data.version || 1,
});

export const transformToLocalBlok = (data: any): LocalBlok => ({
  id: data.id,
  divisiId: data.divisi_id || data.divisiId,
  estateId: data.estate_id || data.estateId,
  companyId: data.company_id || data.companyId,
  code: data.code,
  name: data.name,
  description: data.description,
  area: data.area,
  plantingYear: data.planting_year || data.plantingYear,
  palmCount: data.palm_count || data.palmCount,
  varietyType: data.variety_type || data.varietyType,
  latitude: data.latitude,
  longitude: data.longitude,
  elevation: data.elevation,
  isActive: Boolean(data.is_active ?? data.isActive ?? true),
  createdAt: data.created_at || data.createdAt,
  updatedAt: data.updated_at || data.updatedAt,
  syncStatus: data.sync_status || data.syncStatus || 'SYNCED',
  syncedAt: data.synced_at || data.syncedAt,
  version: data.version || 1,
});

export const transformToLocalEmployee = (data: any): LocalEmployee => ({
  id: data.id,
  companyId: data.company_id || data.companyId,
  employeeId: data.employee_id || data.employeeId,
  fullName: data.full_name || data.fullName,
  position: data.position,
  department: data.department,
  phone: data.phone,
  address: data.address,
  birthDate: data.birth_date || data.birthDate,
  hireDate: data.hire_date || data.hireDate,
  isActive: Boolean(data.is_active ?? data.isActive ?? true),
  employeeType: data.employee_type || data.employeeType || 'PERMANENT',
  createdAt: data.created_at || data.createdAt,
  updatedAt: data.updated_at || data.updatedAt,
  syncStatus: data.sync_status || data.syncStatus || 'SYNCED',
  syncedAt: data.synced_at || data.syncedAt,
  version: data.version || 1,
});

// Transform to database row format
export const transformCompanyToDatabaseRow = (company: LocalCompany) => ({
  id: company.id,
  code: company.code,
  name: company.name,
  description: company.description,
  is_active: company.isActive ? 1 : 0,
  created_at: company.createdAt,
  updated_at: company.updatedAt,
  sync_status: company.syncStatus,
  synced_at: company.syncedAt,
  version: company.version,
});

export const transformEstateToDatabaseRow = (estate: LocalEstate) => ({
  id: estate.id,
  company_id: estate.companyId,
  code: estate.code,
  name: estate.name,
  description: estate.description,
  location: estate.location,
  area: estate.area,
  is_active: estate.isActive ? 1 : 0,
  created_at: estate.createdAt,
  updated_at: estate.updatedAt,
  sync_status: estate.syncStatus,
  synced_at: estate.syncedAt,
  version: estate.version,
});

export const transformDivisiToDatabaseRow = (divisi: LocalDivisi) => ({
  id: divisi.id,
  estate_id: divisi.estateId,
  company_id: divisi.companyId,
  code: divisi.code,
  name: divisi.name,
  description: divisi.description,
  area: divisi.area,
  is_active: divisi.isActive ? 1 : 0,
  created_at: divisi.createdAt,
  updated_at: divisi.updatedAt,
  sync_status: divisi.syncStatus,
  synced_at: divisi.syncedAt,
  version: divisi.version,
});

export const transformBlokToDatabaseRow = (blok: LocalBlok) => ({
  id: blok.id,
  divisi_id: blok.divisiId,
  estate_id: blok.estateId,
  company_id: blok.companyId,
  code: blok.code,
  name: blok.name,
  description: blok.description,
  area: blok.area,
  planting_year: blok.plantingYear,
  palm_count: blok.palmCount,
  variety_type: blok.varietyType,
  latitude: blok.latitude,
  longitude: blok.longitude,
  elevation: blok.elevation,
  is_active: blok.isActive ? 1 : 0,
  created_at: blok.createdAt,
  updated_at: blok.updatedAt,
  sync_status: blok.syncStatus,
  synced_at: blok.syncedAt,
  version: blok.version,
});

export const transformEmployeeToDatabaseRow = (employee: LocalEmployee) => ({
  id: employee.id,
  company_id: employee.companyId,
  employee_id: employee.employeeId,
  full_name: employee.fullName,
  position: employee.position,
  department: employee.department,
  phone: employee.phone,
  address: employee.address,
  birth_date: employee.birthDate,
  hire_date: employee.hireDate,
  is_active: employee.isActive ? 1 : 0,
  employee_type: employee.employeeType,
  created_at: employee.createdAt,
  updated_at: employee.updatedAt,
  sync_status: employee.syncStatus,
  synced_at: employee.syncedAt,
  version: employee.version,
});