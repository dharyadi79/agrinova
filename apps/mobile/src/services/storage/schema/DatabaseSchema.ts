/**
 * Database Schema Definitions for Agrinova Mobile
 * Supports offline-first architecture with domain-driven design
 */

export interface DatabaseTable {
  name: string;
  schema: string;
  indexes?: string[];
}

export interface DatabaseMigration {
  version: number;
  description: string;
  up: string[];
  down?: string[];
}

export const CURRENT_DATABASE_VERSION = 3;

// Core domain tables
export const DATABASE_TABLES: DatabaseTable[] = [
  // Authentication & User Management
  {
    name: 'users',
    schema: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('MANDOR', 'ASISTEN', 'SATPAM', 'MANAGER', 'AREA_MANAGER')),
        company_id TEXT NOT NULL,
        estate_id TEXT NOT NULL,
        divisi_id TEXT,
        blok_id TEXT,
        is_active INTEGER DEFAULT 1,
        permissions TEXT, -- JSON string
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT,
        version INTEGER DEFAULT 1
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);',
      'CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);',
      'CREATE INDEX IF NOT EXISTS idx_users_company ON users (company_id);',
      'CREATE INDEX IF NOT EXISTS idx_users_estate ON users (estate_id);'
    ]
  },

  // Offline Authentication
  {
    name: 'cached_credentials',
    schema: `
      CREATE TABLE IF NOT EXISTS cached_credentials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        user_data TEXT NOT NULL, -- JSON string
        biometric_enabled INTEGER DEFAULT 0,
        last_login TEXT,
        login_count INTEGER DEFAULT 0,
        active INTEGER DEFAULT 1,
        expires_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_cached_credentials_email ON cached_credentials (email, active);',
      'CREATE INDEX IF NOT EXISTS idx_cached_credentials_user ON cached_credentials (user_id);'
    ]
  },

  // Login Sessions
  {
    name: 'login_sessions',
    schema: `
      CREATE TABLE IF NOT EXISTS login_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL,
        login_time TEXT NOT NULL,
        logout_time TEXT,
        is_offline INTEGER DEFAULT 0,
        device_info TEXT NOT NULL, -- JSON string
        location_data TEXT, -- JSON string with GPS coordinates
        duration INTEGER,
        session_status TEXT DEFAULT 'ACTIVE' CHECK(session_status IN ('ACTIVE', 'EXPIRED', 'LOGGED_OUT')),
        created_at TEXT NOT NULL,
        updated_at TEXT
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_login_sessions_user ON login_sessions (user_id, login_time);',
      'CREATE INDEX IF NOT EXISTS idx_login_sessions_status ON login_sessions (session_status);'
    ]
  },

  // Panen Domain
  {
    name: 'panen',
    schema: `
      CREATE TABLE IF NOT EXISTS panen (
        id TEXT PRIMARY KEY,
        tanggal_panen TEXT NOT NULL,
        waktu_mulai TEXT NOT NULL,
        waktu_selesai TEXT,
        company_id TEXT NOT NULL,
        estate_id TEXT NOT NULL,
        divisi_id TEXT NOT NULL,
        blok_id TEXT NOT NULL,
        mandor_id TEXT NOT NULL,
        karyawan_ids TEXT NOT NULL, -- JSON array
        janjang_panen INTEGER NOT NULL,
        tonase_panen REAL NOT NULL,
        kualitas_grade TEXT NOT NULL CHECK(kualitas_grade IN ('A', 'B', 'C')),
        status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED')),
        approved_by TEXT,
        approved_at TEXT,
        rejection_reason TEXT,
        is_online INTEGER DEFAULT 0,
        synced_at TEXT,
        conflict_resolved INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        created_by TEXT NOT NULL,
        device_id TEXT NOT NULL,
        version INTEGER DEFAULT 1
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_panen_mandor ON panen (mandor_id, tanggal_panen);',
      'CREATE INDEX IF NOT EXISTS idx_panen_status ON panen (status);',
      'CREATE INDEX IF NOT EXISTS idx_panen_location ON panen (company_id, estate_id, divisi_id, blok_id);',
      'CREATE INDEX IF NOT EXISTS idx_panen_date ON panen (tanggal_panen);',
      'CREATE INDEX IF NOT EXISTS idx_panen_sync ON panen (synced_at) WHERE synced_at IS NULL;'
    ]
  },

  // Gate Check Domain
  {
    name: 'gate_checks',
    schema: `
      CREATE TABLE IF NOT EXISTS gate_checks (
        id TEXT PRIMARY KEY,
        nomor_polisi TEXT NOT NULL,
        supir_nama TEXT NOT NULL,
        supir_phone TEXT,
        company_id TEXT NOT NULL,
        estate_id TEXT NOT NULL,
        divisi_id TEXT NOT NULL,
        blok_id TEXT NOT NULL,
        gate_id TEXT NOT NULL,
        gate_name TEXT NOT NULL,
        jenis_aktivitas TEXT NOT NULL CHECK(jenis_aktivitas IN ('MASUK', 'KELUAR')),
        waktu_masuk TEXT NOT NULL,
        waktu_keluar TEXT,
        nomor_do TEXT NOT NULL,
        qr_code_do TEXT,
        estimasi_muatan REAL NOT NULL,
        muatan_aktual REAL,
        jenis_muatan TEXT NOT NULL CHECK(jenis_muatan IN ('TBS', 'CPO', 'KERNEL', 'LAINNYA')),
        status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'VALIDATED', 'INVALID', 'COMPLETED')),
        validated_by TEXT,
        validated_at TEXT,
        invalid_reason TEXT,
        foto_truk TEXT, -- Base64 or file path
        foto_muatan TEXT,
        foto_supir TEXT,
        related_panen_ids TEXT, -- JSON array
        is_data_match INTEGER DEFAULT 1,
        matching_discrepancies TEXT, -- JSON array
        is_online INTEGER DEFAULT 0,
        synced_at TEXT,
        conflict_resolved INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        created_by TEXT NOT NULL,
        device_id TEXT NOT NULL,
        version INTEGER DEFAULT 1
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_gate_checks_truck ON gate_checks (nomor_polisi, waktu_masuk);',
      'CREATE INDEX IF NOT EXISTS idx_gate_checks_gate ON gate_checks (gate_id, waktu_masuk);',
      'CREATE INDEX IF NOT EXISTS idx_gate_checks_do ON gate_checks (nomor_do);',
      'CREATE INDEX IF NOT EXISTS idx_gate_checks_status ON gate_checks (status);',
      'CREATE INDEX IF NOT EXISTS idx_gate_checks_active ON gate_checks (jenis_aktivitas, waktu_keluar) WHERE waktu_keluar IS NULL;',
      'CREATE INDEX IF NOT EXISTS idx_gate_checks_sync ON gate_checks (synced_at) WHERE synced_at IS NULL;'
    ]
  },

  // Approval Domain
  {
    name: 'approvals',
    schema: `
      CREATE TABLE IF NOT EXISTS approvals (
        id TEXT PRIMARY KEY,
        entity_type TEXT NOT NULL CHECK(entity_type IN ('PANEN', 'GATECHECK', 'REPORT', 'ADJUSTMENT')),
        entity_id TEXT NOT NULL,
        entity_data TEXT, -- JSON snapshot
        workflow_step TEXT NOT NULL,
        workflow_type TEXT NOT NULL CHECK(workflow_type IN ('SINGLE_STEP', 'MULTI_STEP', 'HIERARCHICAL')),
        required_approvers TEXT NOT NULL, -- JSON array
        current_approver TEXT,
        requested_by TEXT NOT NULL,
        requested_at TEXT NOT NULL,
        request_reason TEXT,
        priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK(priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
        status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'CANCELLED', 'EXPIRED')),
        approved_by TEXT,
        approved_at TEXT,
        rejected_by TEXT,
        rejected_at TEXT,
        rejection_reason TEXT,
        approval_history TEXT, -- JSON array
        company_id TEXT NOT NULL,
        estate_id TEXT NOT NULL,
        divisi_id TEXT,
        blok_id TEXT,
        deadline TEXT,
        escalation_rules TEXT, -- JSON array
        escalation_level INTEGER DEFAULT 0,
        notifications_sent TEXT DEFAULT '[]', -- JSON array
        reminders_sent INTEGER DEFAULT 0,
        is_online INTEGER DEFAULT 0,
        synced_at TEXT,
        conflict_resolved INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        device_id TEXT NOT NULL,
        version INTEGER DEFAULT 1
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_approvals_approver ON approvals (current_approver, status);',
      'CREATE INDEX IF NOT EXISTS idx_approvals_requester ON approvals (requested_by, requested_at);',
      'CREATE INDEX IF NOT EXISTS idx_approvals_entity ON approvals (entity_type, entity_id);',
      'CREATE INDEX IF NOT EXISTS idx_approvals_status ON approvals (status, priority);',
      'CREATE INDEX IF NOT EXISTS idx_approvals_deadline ON approvals (deadline) WHERE deadline IS NOT NULL;',
      'CREATE INDEX IF NOT EXISTS idx_approvals_sync ON approvals (synced_at) WHERE synced_at IS NULL;'
    ]
  },

  // Master Data - Companies
  {
    name: 'companies',
    schema: `
      CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT UNIQUE,
        address TEXT,
        phone TEXT,
        email TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT,
        version INTEGER DEFAULT 1
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_companies_code ON companies (code);',
      'CREATE INDEX IF NOT EXISTS idx_companies_active ON companies (is_active);'
    ]
  },

  // Master Data - Estates
  {
    name: 'estates',
    schema: `
      CREATE TABLE IF NOT EXISTS estates (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        name TEXT NOT NULL,
        code TEXT,
        address TEXT,
        luas_total REAL,
        coordinates TEXT, -- JSON with lat/lng
        is_active INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT,
        version INTEGER DEFAULT 1,
        FOREIGN KEY (company_id) REFERENCES companies (id)
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_estates_company ON estates (company_id);',
      'CREATE INDEX IF NOT EXISTS idx_estates_code ON estates (code);',
      'CREATE INDEX IF NOT EXISTS idx_estates_active ON estates (is_active);'
    ]
  },

  // Master Data - Divisi
  {
    name: 'divisi',
    schema: `
      CREATE TABLE IF NOT EXISTS divisi (
        id TEXT PRIMARY KEY,
        estate_id TEXT NOT NULL,
        name TEXT NOT NULL,
        code TEXT,
        luas_hektar REAL,
        mandor_id TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT,
        version INTEGER DEFAULT 1,
        FOREIGN KEY (estate_id) REFERENCES estates (id)
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_divisi_estate ON divisi (estate_id);',
      'CREATE INDEX IF NOT EXISTS idx_divisi_mandor ON divisi (mandor_id);',
      'CREATE INDEX IF NOT EXISTS idx_divisi_active ON divisi (is_active);'
    ]
  },

  // Master Data - Blok
  {
    name: 'blok',
    schema: `
      CREATE TABLE IF NOT EXISTS blok (
        id TEXT PRIMARY KEY,
        divisi_id TEXT NOT NULL,
        name TEXT NOT NULL,
        code TEXT,
        luas_hektar REAL,
        tahun_tanam INTEGER,
        jenis_bibit TEXT,
        produktivitas_target REAL,
        coordinates TEXT, -- JSON with boundaries
        is_active INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT,
        version INTEGER DEFAULT 1,
        FOREIGN KEY (divisi_id) REFERENCES divisi (id)
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_blok_divisi ON blok (divisi_id);',
      'CREATE INDEX IF NOT EXISTS idx_blok_code ON blok (code);',
      'CREATE INDEX IF NOT EXISTS idx_blok_active ON blok (is_active);'
    ]
  },

  // Master Data - Karyawan
  {
    name: 'karyawan',
    schema: `
      CREATE TABLE IF NOT EXISTS karyawan (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        nik TEXT UNIQUE,
        email TEXT,
        phone TEXT,
        divisi_id TEXT,
        jabatan TEXT,
        status_kerja TEXT DEFAULT 'AKTIF' CHECK(status_kerja IN ('AKTIF', 'CUTI', 'NONAKTIF')),
        tanggal_masuk TEXT,
        alamat TEXT,
        foto TEXT, -- Base64 or file path
        is_active INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        synced_at TEXT,
        version INTEGER DEFAULT 1,
        FOREIGN KEY (divisi_id) REFERENCES divisi (id)
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_karyawan_nik ON karyawan (nik);',
      'CREATE INDEX IF NOT EXISTS idx_karyawan_divisi ON karyawan (divisi_id);',
      'CREATE INDEX IF NOT EXISTS idx_karyawan_jabatan ON karyawan (jabatan);',
      'CREATE INDEX IF NOT EXISTS idx_karyawan_status ON karyawan (status_kerja);'
    ]
  },

  // Sync Management
  {
    name: 'sync_queue',
    schema: `
      CREATE TABLE IF NOT EXISTS sync_queue (
        id TEXT PRIMARY KEY,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        action TEXT NOT NULL CHECK(action IN ('CREATE', 'UPDATE', 'DELETE')),
        payload TEXT NOT NULL, -- JSON data
        priority INTEGER DEFAULT 1, -- 1=HIGH, 2=MEDIUM, 3=LOW
        retry_count INTEGER DEFAULT 0,
        max_retries INTEGER DEFAULT 3,
        last_error TEXT,
        scheduled_at TEXT, -- When to retry
        created_at TEXT NOT NULL,
        processed_at TEXT
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_sync_queue_priority ON sync_queue (priority, created_at) WHERE processed_at IS NULL;',
      'CREATE INDEX IF NOT EXISTS idx_sync_queue_table ON sync_queue (table_name, record_id);',
      'CREATE INDEX IF NOT EXISTS idx_sync_queue_retry ON sync_queue (retry_count, scheduled_at) WHERE processed_at IS NULL;'
    ]
  },

  // Conflict Resolution
  {
    name: 'sync_conflicts',
    schema: `
      CREATE TABLE IF NOT EXISTS sync_conflicts (
        id TEXT PRIMARY KEY,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        local_data TEXT NOT NULL, -- JSON
        server_data TEXT NOT NULL, -- JSON
        conflict_type TEXT NOT NULL CHECK(conflict_type IN ('UPDATE_CONFLICT', 'DELETE_CONFLICT', 'CREATE_CONFLICT')),
        resolution_strategy TEXT, -- 'SERVER_WINS', 'CLIENT_WINS', 'MERGE', 'MANUAL'
        resolved INTEGER DEFAULT 0,
        resolved_by TEXT,
        resolved_at TEXT,
        created_at TEXT NOT NULL
      );
    `,
    indexes: [
      'CREATE INDEX IF NOT EXISTS idx_sync_conflicts_unresolved ON sync_conflicts (resolved, created_at) WHERE resolved = 0;',
      'CREATE INDEX IF NOT EXISTS idx_sync_conflicts_record ON sync_conflicts (table_name, record_id);'
    ]
  },

  // Application Settings
  {
    name: 'app_settings',
    schema: `
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        data_type TEXT DEFAULT 'string' CHECK(data_type IN ('string', 'number', 'boolean', 'json')),
        description TEXT,
        is_user_configurable INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `
  },

  // Device Information
  {
    name: 'device_info',
    schema: `
      CREATE TABLE IF NOT EXISTS device_info (
        id TEXT PRIMARY KEY,
        device_name TEXT NOT NULL,
        device_model TEXT NOT NULL,
        os_version TEXT NOT NULL,
        app_version TEXT NOT NULL,
        installation_id TEXT UNIQUE NOT NULL,
        first_installed_at TEXT NOT NULL,
        last_active_at TEXT NOT NULL,
        total_usage_hours INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `
  }
];

// Database migrations for version upgrades
export const DATABASE_MIGRATIONS: DatabaseMigration[] = [
  {
    version: 2,
    description: 'Add approval workflow support and enhanced gate check features',
    up: [
      // Add new columns to existing tables
      'ALTER TABLE panen ADD COLUMN karyawan_ids TEXT;',
      'ALTER TABLE panen ADD COLUMN kualitas_grade TEXT DEFAULT "A";',
      'ALTER TABLE panen ADD COLUMN conflict_resolved INTEGER DEFAULT 0;',
      'ALTER TABLE panen ADD COLUMN device_id TEXT;',
      'ALTER TABLE panen ADD COLUMN version INTEGER DEFAULT 1;',
      
      // Update gate_checks table structure
      'ALTER TABLE gate_check RENAME TO gate_checks_old;',
      // Create new gate_checks table with full schema (would be created from DATABASE_TABLES)
      'INSERT INTO gate_checks (id, nomor_polisi, supir_nama, company_id, estate_id, divisi_id, blok_id, gate_id, gate_name, jenis_aktivitas, waktu_masuk, waktu_keluar, nomor_do, estimasi_muatan, jenis_muatan, created_at, updated_at, created_by, device_id) SELECT id, nomor_polisi, supir_nama, "default_company", estate_asal, "default_divisi", blok_asal, "default_gate", "Main Gate", status, waktu_masuk, waktu_keluar, nomor_do, estimasi_muatan, "TBS", created_at, updated_at, satpam_id, "unknown_device" FROM gate_checks_old;',
      'DROP TABLE gate_checks_old;'
    ],
    down: [
      'ALTER TABLE panen DROP COLUMN karyawan_ids;',
      'ALTER TABLE panen DROP COLUMN kualitas_grade;',
      'ALTER TABLE panen DROP COLUMN conflict_resolved;',
      'ALTER TABLE panen DROP COLUMN device_id;',
      'ALTER TABLE panen DROP COLUMN version;'
    ]
  },
  {
    version: 3,
    description: 'Add comprehensive sync and conflict resolution',
    up: [
      // Create sync_conflicts table (defined in DATABASE_TABLES)
      // Add indexes for better performance
      'CREATE INDEX IF NOT EXISTS idx_panen_created_by ON panen (created_by);',
      'CREATE INDEX IF NOT EXISTS idx_gate_checks_created_by ON gate_checks (created_by);',
      'CREATE INDEX IF NOT EXISTS idx_approvals_escalation ON approvals (escalation_level, deadline) WHERE escalation_level > 0;'
    ]
  }
];

export const INITIAL_SETTINGS = [
  { key: 'sync_interval', value: '300000', data_type: 'number', description: 'Sync interval in milliseconds (5 minutes)' },
  { key: 'offline_mode_enabled', value: 'true', data_type: 'boolean', description: 'Enable offline mode functionality' },
  { key: 'auto_backup_enabled', value: 'true', data_type: 'boolean', description: 'Enable automatic data backup' },
  { key: 'biometric_auth_enabled', value: 'false', data_type: 'boolean', description: 'Enable biometric authentication' },
  { key: 'notification_sound_enabled', value: 'true', data_type: 'boolean', description: 'Enable notification sounds' },
  { key: 'data_compression_enabled', value: 'true', data_type: 'boolean', description: 'Enable data compression for sync' },
  { key: 'last_master_data_sync', value: '', data_type: 'string', description: 'Last master data synchronization timestamp' },
  { key: 'current_user_id', value: '', data_type: 'string', description: 'Currently logged in user ID' },
  { key: 'current_user_role', value: '', data_type: 'string', description: 'Currently logged in user role' }
];