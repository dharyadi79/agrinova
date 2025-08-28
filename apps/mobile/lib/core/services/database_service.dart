import 'dart:async';
import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart';

import '../config/app_config.dart';
import '../utils/logger.dart';
import '../models/local_models.dart';

class DatabaseService {
  static Database? _database;
  static const String _databaseName = AppConfig.databaseName;
  static const int _databaseVersion = AppConfig.databaseVersion;

  Future<Database> get database async {
    _database ??= await _initDatabase();
    return _database!;
  }

  Future<Database> _initDatabase() async {
    final databasesPath = await getDatabasesPath();
    final path = join(databasesPath, _databaseName);

    AppLogger.info('Initializing database at: $path');

    return await openDatabase(
      path,
      version: _databaseVersion,
      onCreate: _onCreate,
      onUpgrade: _onUpgrade,
      onOpen: _onOpen,
    );
  }

  Future<void> _onCreate(Database db, int version) async {
    AppLogger.info('Creating database tables for version $version');

    // Create all tables
    await _createCompanyTables(db);
    await _createUserTables(db);
    await _createPanenTables(db);
    await _createSyncTables(db);
    await _createGateCheckTables(db);
    await _createSettingsTables(db);

    AppLogger.info('Database tables created successfully');
  }

  Future<void> _onUpgrade(Database db, int oldVersion, int newVersion) async {
    AppLogger.info('Upgrading database from version $oldVersion to $newVersion');
    
    // Handle database migrations
    for (int version = oldVersion + 1; version <= newVersion; version++) {
      await _runMigration(db, version);
    }
  }

  Future<void> _onOpen(Database db) async {
    AppLogger.info('Database opened successfully');
    
    // Enable foreign keys
    await db.execute('PRAGMA foreign_keys = ON');
    
    // Set journal mode to WAL for better performance
    await db.execute('PRAGMA journal_mode = WAL');
  }

  Future<void> _runMigration(Database db, int version) async {
    switch (version) {
      case 2:
        // Example migration for version 2
        await db.execute('ALTER TABLE users ADD COLUMN last_sync_at TEXT');
        break;
      // Add more migrations as needed
    }
  }

  // Company and hierarchy tables
  Future<void> _createCompanyTables(Database db) async {
    await db.execute('''
      CREATE TABLE companies (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        description TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'SYNCED',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1
      )
    ''');

    await db.execute('''
      CREATE TABLE estates (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        location TEXT,
        area REAL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'SYNCED',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE,
        UNIQUE (company_id, code)
      )
    ''');

    await db.execute('''
      CREATE TABLE divisis (
        id TEXT PRIMARY KEY,
        estate_id TEXT NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        area REAL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'SYNCED',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (estate_id) REFERENCES estates (id) ON DELETE CASCADE,
        UNIQUE (estate_id, code)
      )
    ''');

    await db.execute('''
      CREATE TABLE blocks (
        id TEXT PRIMARY KEY,
        divisi_id TEXT NOT NULL,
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
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'SYNCED',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (divisi_id) REFERENCES divisis (id) ON DELETE CASCADE,
        UNIQUE (divisi_id, code)
      )
    ''');

    // Create indexes for performance
    await db.execute('CREATE INDEX idx_estates_company_id ON estates (company_id)');
    await db.execute('CREATE INDEX idx_divisis_estate_id ON divisis (estate_id)');
    await db.execute('CREATE INDEX idx_blocks_divisi_id ON blocks (divisi_id)');
  }

  // User and authentication tables
  Future<void> _createUserTables(Database db) async {
    await db.execute('''
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        employee_id TEXT NOT NULL UNIQUE,
        username TEXT NOT NULL UNIQUE,
        email TEXT UNIQUE,
        phone TEXT,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        last_login_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'SYNCED',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
      )
    ''');

    await db.execute('''
      CREATE TABLE user_estates (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        estate_id TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        FOREIGN KEY (estate_id) REFERENCES estates (id) ON DELETE CASCADE,
        UNIQUE (user_id, estate_id)
      )
    ''');

    await db.execute('''
      CREATE TABLE user_divisis (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        divisi_id TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        FOREIGN KEY (divisi_id) REFERENCES divisis (id) ON DELETE CASCADE,
        UNIQUE (user_id, divisi_id)
      )
    ''');

    await db.execute('''
      CREATE TABLE offline_auth (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE,
        offline_password_hash TEXT,
        offline_token_hash TEXT,
        offline_enabled INTEGER NOT NULL DEFAULT 0,
        offline_duration INTEGER NOT NULL DEFAULT 7,
        last_sync_at TEXT,
        offline_expires_at TEXT,
        max_offline_attempts INTEGER NOT NULL DEFAULT 5,
        current_offline_attempts INTEGER NOT NULL DEFAULT 0,
        offline_locked_until TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    ''');

    // Create indexes
    await db.execute('CREATE INDEX idx_users_company_id ON users (company_id)');
    await db.execute('CREATE INDEX idx_users_role ON users (role)');
    await db.execute('CREATE INDEX idx_user_estates_user_id ON user_estates (user_id)');
    await db.execute('CREATE INDEX idx_user_divisis_user_id ON user_divisis (user_id)');
  }

  // Panen (harvest) tables
  Future<void> _createPanenTables(Database db) async {
    await db.execute('''
      CREATE TABLE employees (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL,
        employee_id TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        position TEXT,
        department TEXT,
        phone TEXT,
        address TEXT,
        birth_date TEXT,
        hire_date TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        employee_type TEXT NOT NULL DEFAULT 'PERMANENT',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'SYNCED',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
      )
    ''');

    await db.execute('''
      CREATE TABLE panen (
        id TEXT PRIMARY KEY,
        panen_number TEXT NOT NULL UNIQUE,
        block_id TEXT NOT NULL,
        harvest_date TEXT NOT NULL,
        mandor_id TEXT NOT NULL,
        approved_by_id TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING',
        approval_date TEXT,
        rejection_reason TEXT,
        total_employees INTEGER NOT NULL DEFAULT 0,
        total_tbs INTEGER NOT NULL DEFAULT 0,
        total_weight REAL NOT NULL DEFAULT 0,
        total_brondolan REAL NOT NULL DEFAULT 0,
        average_ripeness TEXT,
        notes TEXT,
        pks_weight REAL,
        bjr REAL,
        oer REAL,
        ker REAL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'PENDING',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (block_id) REFERENCES blocks (id),
        FOREIGN KEY (mandor_id) REFERENCES users (id),
        FOREIGN KEY (approved_by_id) REFERENCES users (id)
      )
    ''');

    await db.execute('''
      CREATE TABLE panen_employees (
        id TEXT PRIMARY KEY,
        panen_id TEXT NOT NULL,
        employee_id TEXT NOT NULL,
        role TEXT,
        tbs_count INTEGER NOT NULL DEFAULT 0,
        weight REAL NOT NULL DEFAULT 0,
        brondolan REAL NOT NULL DEFAULT 0,
        work_hours REAL,
        overtime_hours REAL,
        check_in_time TEXT,
        check_out_time TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'SYNCED',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (panen_id) REFERENCES panen (id) ON DELETE CASCADE,
        FOREIGN KEY (employee_id) REFERENCES employees (id),
        UNIQUE (panen_id, employee_id)
      )
    ''');

    await db.execute('''
      CREATE TABLE tbs (
        id TEXT PRIMARY KEY,
        panen_id TEXT NOT NULL,
        block_id TEXT NOT NULL,
        recorded_by_id TEXT NOT NULL,
        tbs_number TEXT,
        weight REAL NOT NULL,
        ripeness TEXT NOT NULL,
        quality TEXT NOT NULL DEFAULT 'GOOD',
        brondolan REAL NOT NULL DEFAULT 0,
        defects TEXT,
        latitude REAL,
        longitude REAL,
        palm_tree_number TEXT,
        collection_time TEXT NOT NULL,
        transport_time TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'PENDING',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (panen_id) REFERENCES panen (id) ON DELETE CASCADE,
        FOREIGN KEY (block_id) REFERENCES blocks (id),
        FOREIGN KEY (recorded_by_id) REFERENCES users (id)
      )
    ''');

    // Create indexes
    await db.execute('CREATE INDEX idx_panen_block_id ON panen (block_id)');
    await db.execute('CREATE INDEX idx_panen_mandor_id ON panen (mandor_id)');
    await db.execute('CREATE INDEX idx_panen_status ON panen (status)');
    await db.execute('CREATE INDEX idx_panen_harvest_date ON panen (harvest_date)');
    await db.execute('CREATE INDEX idx_panen_sync_status ON panen (sync_status)');
    await db.execute('CREATE INDEX idx_tbs_panen_id ON tbs (panen_id)');
    await db.execute('CREATE INDEX idx_tbs_collection_time ON tbs (collection_time)');
  }

  // Gate check tables
  Future<void> _createGateCheckTables(Database db) async {
    await db.execute('''
      CREATE TABLE gate_checks (
        id TEXT PRIMARY KEY,
        estate_id TEXT NOT NULL,
        satpam_id TEXT NOT NULL,
        truck_plate TEXT NOT NULL,
        driver_name TEXT NOT NULL,
        driver_phone TEXT,
        gate_type TEXT NOT NULL,
        estimated_load REAL,
        actual_load REAL,
        do_number TEXT,
        notes TEXT,
        entry_time TEXT,
        exit_time TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'PENDING',
        synced_at TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (estate_id) REFERENCES estates (id),
        FOREIGN KEY (satpam_id) REFERENCES users (id)
      )
    ''');

    await db.execute('CREATE INDEX idx_gate_checks_estate_id ON gate_checks (estate_id)');
    await db.execute('CREATE INDEX idx_gate_checks_satpam_id ON gate_checks (satpam_id)');
    await db.execute('CREATE INDEX idx_gate_checks_truck_plate ON gate_checks (truck_plate)');
    await db.execute('CREATE INDEX idx_gate_checks_gate_type ON gate_checks (gate_type)');
    await db.execute('CREATE INDEX idx_gate_checks_entry_time ON gate_checks (entry_time)');
  }

  // Sync and audit tables
  Future<void> _createSyncTables(Database db) async {
    await db.execute('''
      CREATE TABLE sync_logs (
        id TEXT PRIMARY KEY,
        device_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        status TEXT NOT NULL,
        error_message TEXT,
        synced_at TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0
      )
    ''');

    await db.execute('''
      CREATE TABLE sync_queue (
        id TEXT PRIMARY KEY,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        data TEXT NOT NULL,
        priority INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_retry_at TEXT,
        error_message TEXT
      )
    ''');

    await db.execute('''
      CREATE TABLE conflict_resolution (
        id TEXT PRIMARY KEY,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        local_data TEXT NOT NULL,
        server_data TEXT NOT NULL,
        conflict_type TEXT NOT NULL,
        resolution_strategy TEXT,
        resolved_data TEXT,
        is_resolved INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        resolved_at TEXT
      )
    ''');

    // Create indexes
    await db.execute('CREATE INDEX idx_sync_logs_table_name ON sync_logs (table_name)');
    await db.execute('CREATE INDEX idx_sync_logs_status ON sync_logs (status)');
    await db.execute('CREATE INDEX idx_sync_queue_priority ON sync_queue (priority DESC)');
    await db.execute('CREATE INDEX idx_sync_queue_created_at ON sync_queue (created_at)');
    await db.execute('CREATE INDEX idx_conflict_resolution_resolved ON conflict_resolution (is_resolved)');
  }

  // Settings and configuration tables
  Future<void> _createSettingsTables(Database db) async {
    await db.execute('''
      CREATE TABLE app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'string',
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE user_preferences (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        preference_key TEXT NOT NULL,
        preference_value TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        UNIQUE (user_id, preference_key)
      )
    ''');

    await db.execute('''
      CREATE TABLE cached_data (
        id TEXT PRIMARY KEY,
        cache_key TEXT NOT NULL UNIQUE,
        data TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    ''');

    // Create indexes
    await db.execute('CREATE INDEX idx_user_preferences_user_id ON user_preferences (user_id)');
    await db.execute('CREATE INDEX idx_cached_data_expires_at ON cached_data (expires_at)');
  }

  // Database operations
  Future<void> initialize() async {
    await database;
    AppLogger.info('Database service initialized');
  }

  Future<void> close() async {
    if (_database != null) {
      await _database!.close();
      _database = null;
      AppLogger.info('Database closed');
    }
  }

  Future<void> clearDatabase() async {
    final db = await database;
    
    // Get all table names
    final tables = await db.rawQuery(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
    );
    
    // Delete all data from tables
    for (final table in tables) {
      final tableName = table['name'] as String;
      await db.delete(tableName);
    }
    
    AppLogger.info('Database cleared');
  }

  Future<Map<String, int>> getDatabaseStats() async {
    final db = await database;
    final stats = <String, int>{};
    
    // Get row counts for main tables
    final tables = [
      'companies', 'estates', 'divisis', 'blocks',
      'users', 'employees', 'panen', 'tbs',
      'gate_checks', 'sync_logs', 'sync_queue'
    ];
    
    for (final table in tables) {
      try {
        final result = await db.rawQuery('SELECT COUNT(*) as count FROM $table');
        stats[table] = result.first['count'] as int;
      } catch (e) {
        stats[table] = 0;
      }
    }
    
    return stats;
  }

  Future<int> getPendingSyncCount() async {
    final db = await database;
    final result = await db.rawQuery(
      "SELECT COUNT(*) as count FROM sync_queue WHERE retry_count < 3",
    );
    return result.first['count'] as int;
  }

  Future<void> vacuum() async {
    final db = await database;
    await db.execute('VACUUM');
    AppLogger.info('Database vacuumed');
  }

  Future<int> getDatabaseSize() async {
    final db = await database;
    final result = await db.rawQuery('PRAGMA page_count');
    final pageCount = result.first['page_count'] as int;
    
    final pageSizeResult = await db.rawQuery('PRAGMA page_size');
    final pageSize = pageSizeResult.first['page_size'] as int;
    
    return pageCount * pageSize;
  }
}