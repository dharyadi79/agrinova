import 'dart:async';
import 'dart:io';
import 'dart:convert';
import 'package:sqflite/sqflite.dart';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as path;
import 'package:logger/logger.dart';
import 'package:uuid/uuid.dart';

import 'migrations/gate_check_sync_migration_v8.dart';

/// Enhanced Database Service for Agrinova Mobile App
/// 
/// Features:
/// - Offline-first architecture with SQLite
/// - JWT authentication support with secure token management
/// - Comprehensive sync management with conflict resolution
/// - Role-based data access (Mandor, Asisten, Satpam)
/// - Performance-optimized with proper indexing
/// - Transaction support for data integrity
/// - Audit logging and security event tracking
class EnhancedDatabaseService {
  static Database? _database;
  static final EnhancedDatabaseService _instance = EnhancedDatabaseService._internal();
  
  factory EnhancedDatabaseService() => _instance;
  EnhancedDatabaseService._internal();
  
  final Logger _logger = Logger();
  final Uuid _uuid = const Uuid();
  
  // Enhanced database version with new schema (Updated for Intent-Based QR System)
  static const int _currentDatabaseVersion = 8;
  
  // Get database instance (singleton)
  Future<Database> get database async {
    _database ??= await _initDatabase();
    return _database!;
  }
  
  // Initialize enhanced database with new schema
  Future<Database> _initDatabase() async {
    try {
      final Directory documentsDirectory = await getApplicationDocumentsDirectory();
      final String dbPath = path.join(documentsDirectory.path, 'agrinova_v2.db');
      
      _logger.i('Initializing enhanced database at: $dbPath');
      
      Database? db;
      
      try {
        // Primary initialization attempt
        db = await openDatabase(
          dbPath,
          version: _currentDatabaseVersion,
          onCreate: _createEnhancedTables,
          onUpgrade: _upgradeDatabase,
          onOpen: _onOpenDatabase,
        );
      } catch (primaryError) {
        _logger.w('Primary database initialization failed, trying fallback', error: primaryError);
        
        // Fallback: Try without some advanced features
        try {
          db = await openDatabase(
            dbPath,
            version: _currentDatabaseVersion,
            onCreate: _createEnhancedTables,
            onUpgrade: _upgradeDatabase,
            // Skip onOpen to avoid PRAGMA issues
          );
          _logger.i('Database opened with fallback method (no PRAGMA optimizations)');
        } catch (fallbackError) {
          _logger.e('Fallback database initialization also failed', error: fallbackError);
          rethrow;
        }
      }
      
      // Verify database tables exist after initialization
      await _verifyDatabaseTables(db);
      
      _logger.i('Enhanced database initialization completed successfully');
      return db;
    } catch (e) {
      _logger.e('Critical error during database initialization', error: e);
      rethrow;
    }
  }
  
  // Verify that all expected tables exist
  Future<void> _verifyDatabaseTables(Database db) async {
    try {
      final expectedTables = [
        'users', 'companies', 'estates', 'divisions', 'blocks', 'employees',
        'harvest_records', 'gate_check_records', 'guest_logs', 'gate_check_photos',
        'sync_queue', 'sync_conflicts', 'notifications'
      ];
      
      final missingTables = <String>[];
      
      for (final tableName in expectedTables) {
        try {
          final result = await db.rawQuery(
            "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
            [tableName]
          );
          
          if (result.isEmpty) {
            missingTables.add(tableName);
            _logger.w('Table $tableName does not exist in database');
          } else {
            _logger.d('Verified table exists: $tableName');
          }
        } catch (e) {
          _logger.w('Error checking table $tableName', error: e);
          missingTables.add(tableName);
        }
      }
      
      if (missingTables.isNotEmpty) {
        _logger.w('Missing tables detected: ${missingTables.join(', ')}');
        // For gate check functionality, ensure critical tables exist
        if (missingTables.contains('guest_logs') || missingTables.contains('gate_check_photos')) {
          _logger.i('Creating missing gate check tables');
          await _createMissingGateCheckTables(db, missingTables);
        }
      }
    } catch (e) {
      _logger.e('Critical error during table verification', error: e);
      // Don't rethrow - this is verification, not critical for app function
    }
  }
  
  // Create missing gate check tables if they don't exist
  Future<void> _createMissingGateCheckTables(Database db, List<String> missingTables) async {
    try {
      await db.transaction((txn) async {
        if (missingTables.contains('guest_logs')) {
          await txn.execute('''
            CREATE TABLE IF NOT EXISTS guest_logs (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              guest_id TEXT UNIQUE NOT NULL,
              guest_name TEXT NOT NULL,
              guest_company TEXT,
              guest_purpose TEXT NOT NULL,
              contact_person TEXT,
              driver_name TEXT,
              entry_time INTEGER NOT NULL,
              exit_time INTEGER,
              vehicle_plate TEXT,
              gate_position TEXT NOT NULL,
              status TEXT DEFAULT 'INSIDE' CHECK (status IN ('REGISTERED_FOR_ENTRY', 'INSIDE', 'REGISTERED_FOR_EXIT', 'EXITED', 'CANCELLED')),
              notes TEXT,
              created_by TEXT NOT NULL,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL,
              synced_at INTEGER,
              sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED', 'CONFLICT'))
            )
          ''');
          _logger.i('Created missing guest_logs table');
        }
        
        if (missingTables.contains('gate_check_photos')) {
          await txn.execute('''
            CREATE TABLE IF NOT EXISTS gate_check_photos (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              photo_id TEXT UNIQUE NOT NULL,
              related_record_type TEXT NOT NULL CHECK (related_record_type IN ('GATE_CHECK', 'GUEST_LOG', 'QR_SCAN')),
              related_record_id TEXT NOT NULL,
              file_path TEXT NOT NULL,
              file_name TEXT NOT NULL,
              file_size INTEGER NOT NULL,
              photo_type TEXT NOT NULL CHECK (photo_type IN ('ENTRY', 'EXIT', 'VEHICLE', 'GUEST', 'DOCUMENT', 'QR_CODE')),
              latitude REAL,
              longitude REAL,
              metadata TEXT,
              taken_at INTEGER NOT NULL,
              created_by TEXT NOT NULL,
              created_at INTEGER NOT NULL,
              synced_at INTEGER,
              sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED'))
            )
          ''');
          _logger.i('Created missing gate_check_photos table');
        }
        
        // Create essential indexes
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_guest_id ON guest_logs (guest_id)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_status ON guest_logs (status)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_driver_name ON guest_logs (driver_name)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_destination ON guest_logs (destination)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_gate_check_photos_related_record ON gate_check_photos (related_record_type, related_record_id)');
      });
      
      _logger.i('Successfully created missing gate check tables');
    } catch (e) {
      _logger.e('Error creating missing tables', error: e);
      // Don't rethrow - app should continue even if table creation fails
    }
  }
  
  // Create all enhanced tables
  Future<void> _createEnhancedTables(Database db, int version) async {
    _logger.i('Creating enhanced database tables version: $version');
    
    await db.transaction((txn) async {
      // Execute the complete schema from the SQL file
      await _createAuthenticationTables(txn);
      await _createMasterDataTables(txn);
      await _createUserAssignmentTables(txn);
      await _createHarvestTables(txn);
      await _createGateCheckTables(txn);
      await _createSyncTables(txn);
      await _createSystemTables(txn);
      await _createIndexes(txn);
      await _createViews(txn);
    });
    
    _logger.i('Enhanced database tables created successfully');
  }
  
  // Authentication & Security Tables
  Future<void> _createAuthenticationTables(Transaction txn) async {
    // Users table with enhanced security features
    await txn.execute('''
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT UNIQUE NOT NULL,
        username TEXT UNIQUE NOT NULL,
        email TEXT,
        phone TEXT,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('mandor', 'asisten', 'satpam', 'manager', 'area_manager', 'company_admin', 'super_admin')),
        company_id TEXT NOT NULL,
        employee_id TEXT,
        is_active INTEGER DEFAULT 1,
        password_hash TEXT,
        last_login_at INTEGER,
        failed_login_attempts INTEGER DEFAULT 0,
        account_locked_until INTEGER,
        two_factor_enabled INTEGER DEFAULT 0,
        email_verified INTEGER DEFAULT 0,
        must_change_password INTEGER DEFAULT 0,
        reporting_to_area_manager_id TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED', 'CONFLICT')),
        version INTEGER DEFAULT 1,
        local_version INTEGER DEFAULT 1,
        server_version INTEGER DEFAULT 1,
        conflict_data TEXT
      )
    ''');
    
    // JWT Tokens table
    await txn.execute('''
      CREATE TABLE jwt_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        token_type TEXT NOT NULL CHECK (token_type IN ('ACCESS', 'REFRESH', 'OFFLINE')),
        token_hash TEXT NOT NULL,
        device_id TEXT NOT NULL,
        device_fingerprint TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        is_active INTEGER DEFAULT 1,
        is_revoked INTEGER DEFAULT 0,
        revoked_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        last_used_at INTEGER,
        platform TEXT DEFAULT 'FLUTTER' CHECK (platform IN ('FLUTTER', 'ANDROID', 'IOS')),
        app_version TEXT,
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // User Devices table
    await txn.execute('''
      CREATE TABLE user_devices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        device_id TEXT UNIQUE NOT NULL,
        device_name TEXT NOT NULL,
        device_model TEXT,
        platform TEXT NOT NULL CHECK (platform IN ('ANDROID', 'IOS')),
        os_version TEXT,
        app_version TEXT,
        device_fingerprint TEXT NOT NULL,
        is_authorized INTEGER DEFAULT 0,
        is_trusted INTEGER DEFAULT 0,
        is_primary INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        fcm_token TEXT,
        push_notifications_enabled INTEGER DEFAULT 1,
        last_seen_at INTEGER NOT NULL,
        registered_at INTEGER NOT NULL,
        authorized_at INTEGER,
        revoked_at INTEGER,
        revoked_reason TEXT,
        biometric_enabled INTEGER DEFAULT 0,
        pin_enabled INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // Biometric Authentication
    await txn.execute('''
      CREATE TABLE biometric_auth (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        device_id TEXT NOT NULL,
        fingerprint_enabled INTEGER DEFAULT 0,
        face_id_enabled INTEGER DEFAULT 0,
        voice_enabled INTEGER DEFAULT 0,
        fingerprint_hash TEXT,
        face_template_hash TEXT,
        voice_template_hash TEXT,
        is_active INTEGER DEFAULT 0,
        enabled_at INTEGER,
        last_used_at INTEGER,
        failed_attempts INTEGER DEFAULT 0,
        max_failed_attempts INTEGER DEFAULT 5,
        locked_until INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
        FOREIGN KEY (device_id) REFERENCES user_devices (device_id) ON DELETE CASCADE,
        UNIQUE (user_id, device_id)
      )
    ''');
    
    // Offline Authentication
    await txn.execute('''
      CREATE TABLE offline_auth (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT UNIQUE NOT NULL,
        offline_token_hash TEXT,
        offline_pin_hash TEXT,
        offline_enabled INTEGER DEFAULT 0,
        offline_duration_days INTEGER DEFAULT 30,
        last_sync_at INTEGER,
        offline_expires_at INTEGER,
        max_offline_attempts INTEGER DEFAULT 5,
        current_offline_attempts INTEGER DEFAULT 0,
        offline_locked_until INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // Security Events
    await txn.execute('''
      CREATE TABLE security_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        device_id TEXT,
        event_type TEXT NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
        description TEXT NOT NULL,
        metadata TEXT,
        ip_address TEXT,
        platform TEXT,
        is_resolved INTEGER DEFAULT 0,
        resolved_at INTEGER,
        occurred_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Used Tokens (JWT Token Management)
    await txn.execute('''
      CREATE TABLE used_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        jti TEXT UNIQUE NOT NULL,
        user_id TEXT,
        token_type TEXT DEFAULT 'GUEST_ACCESS' CHECK (token_type IN ('GUEST_ACCESS', 'DEVICE_ACCESS', 'TEMPORARY_ACCESS')),
        used_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        device_id TEXT,
        ip_address TEXT,
        user_agent TEXT,
        location_coordinates TEXT,
        validation_method TEXT DEFAULT 'QR_SCAN' CHECK (validation_method IN ('QR_SCAN', 'MANUAL_ENTRY', 'BIOMETRIC')),
        created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED')),
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Guest Tokens (JWT QR Code Metadata)
    await txn.execute('''
      CREATE TABLE guest_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        jti TEXT UNIQUE NOT NULL,
        guest_id TEXT NOT NULL,
        name TEXT NOT NULL,
        vehicle_plate TEXT NOT NULL,
        payload TEXT NOT NULL,
        issued_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        is_used INTEGER DEFAULT 0,
        used_at INTEGER,
        created_by TEXT,
        token_version INTEGER DEFAULT 1,
        device_bound TEXT,
        purpose TEXT,
        cargo_type TEXT,
        estimated_weight REAL,
        do_number TEXT,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED')),
        FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Blacklisted Tokens (Revoked Token Management)
    await txn.execute('''
      CREATE TABLE blacklisted_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        jti TEXT UNIQUE NOT NULL,
        token_type TEXT DEFAULT 'GUEST_ACCESS' CHECK (token_type IN ('GUEST_ACCESS', 'ACCESS', 'REFRESH', 'OFFLINE')),
        revoked_at INTEGER NOT NULL,
        reason TEXT NOT NULL,
        revoked_by TEXT,
        original_expires_at INTEGER,
        guest_id TEXT,
        vehicle_plate TEXT,
        security_incident INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED')),
        FOREIGN KEY (revoked_by) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Access Logs (Gate Check Access Audit Trail)
    await txn.execute('''
      CREATE TABLE access_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        log_id TEXT UNIQUE NOT NULL,
        user_id TEXT,
        user_type TEXT NOT NULL CHECK (user_type IN ('REGISTERED', 'GUEST', 'EMPLOYEE', 'VISITOR', 'CONTRACTOR')),
        name TEXT NOT NULL,
        vehicle_plate TEXT,
        gate_id TEXT NOT NULL,
        action TEXT NOT NULL CHECK (action IN ('entry', 'exit', 'denied', 'override')),
        status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILED', 'PENDING', 'CANCELLED')),
        timestamp INTEGER NOT NULL,
        photo_path TEXT,
        validation_notes TEXT,
        coordinates TEXT,
        validation_method TEXT DEFAULT 'MANUAL' CHECK (validation_method IN ('MANUAL', 'QR_CODE', 'RFID', 'BIOMETRIC')),
        approval_required INTEGER DEFAULT 0,
        approved_by TEXT,
        approval_timestamp INTEGER,
        created_by TEXT NOT NULL,
        device_id TEXT,
        session_id TEXT,
        ip_address TEXT,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED')),
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL,
        FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT,
        FOREIGN KEY (approved_by) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Registered Users (Gate Check Pre-approved Users)
    await txn.execute('''
      CREATE TABLE registered_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        department TEXT,
        position TEXT,
        email TEXT,
        phone TEXT,
        vehicle_plate TEXT,
        rfid_card_id TEXT,
        biometric_template TEXT,
        access_level INTEGER DEFAULT 1 CHECK (access_level IN (1, 2, 3, 4, 5)),
        access_hours TEXT DEFAULT '24/7',
        valid_from INTEGER,
        valid_until INTEGER,
        status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended', 'expired')),
        photo_path TEXT,
        emergency_contact_name TEXT,
        emergency_contact_phone TEXT,
        company_name TEXT,
        visitor_type TEXT CHECK (visitor_type IN ('EMPLOYEE', 'CONTRACTOR', 'VISITOR', 'VENDOR', 'GUEST')),
        special_permissions TEXT,
        notes TEXT,
        created_by TEXT NOT NULL,
        approved_by TEXT,
        approval_timestamp INTEGER,
        last_access_at INTEGER,
        access_count INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED')),
        FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT,
        FOREIGN KEY (approved_by) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
  }
  
  // Master Data Tables
  Future<void> _createMasterDataTables(Transaction txn) async {
    // Companies
    await txn.execute('''
      CREATE TABLE companies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id TEXT UNIQUE NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        local_version INTEGER DEFAULT 1,
        server_version INTEGER DEFAULT 1
      )
    ''');
    
    // Estates
    await txn.execute('''
      CREATE TABLE estates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        estate_id TEXT UNIQUE NOT NULL,
        company_id TEXT NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        location TEXT,
        area_hectares REAL,
        latitude REAL,
        longitude REAL,
        elevation REAL,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        local_version INTEGER DEFAULT 1,
        server_version INTEGER DEFAULT 1,
        FOREIGN KEY (company_id) REFERENCES companies (company_id) ON DELETE CASCADE
      )
    ''');
    
    // Divisions
    await txn.execute('''
      CREATE TABLE divisions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        division_id TEXT UNIQUE NOT NULL,
        estate_id TEXT NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        area_hectares REAL,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        local_version INTEGER DEFAULT 1,
        server_version INTEGER DEFAULT 1,
        FOREIGN KEY (estate_id) REFERENCES estates (estate_id) ON DELETE CASCADE
      )
    ''');
    
    // Blocks
    await txn.execute('''
      CREATE TABLE blocks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        block_id TEXT UNIQUE NOT NULL,
        division_id TEXT NOT NULL,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        area_hectares REAL,
        planting_year INTEGER,
        palm_count INTEGER,
        variety_type TEXT,
        latitude REAL,
        longitude REAL,
        elevation REAL,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        local_version INTEGER DEFAULT 1,
        server_version INTEGER DEFAULT 1,
        FOREIGN KEY (division_id) REFERENCES divisions (division_id) ON DELETE CASCADE
      )
    ''');
    
    // Employees
    await txn.execute('''
      CREATE TABLE employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id TEXT UNIQUE NOT NULL,
        company_id TEXT NOT NULL,
        employee_code TEXT NOT NULL,
        full_name TEXT NOT NULL,
        position TEXT,
        department TEXT,
        phone TEXT,
        address TEXT,
        birth_date INTEGER,
        hire_date INTEGER,
        employee_type TEXT DEFAULT 'BULANAN' CHECK (employee_type IN ('BULANAN', 'KHT', 'BORONGAN', 'KHL')),
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        local_version INTEGER DEFAULT 1,
        server_version INTEGER DEFAULT 1,
        FOREIGN KEY (company_id) REFERENCES companies (company_id) ON DELETE CASCADE
      )
    ''');
  }
  
  // User Assignment Tables
  Future<void> _createUserAssignmentTables(Transaction txn) async {
    // User Estates
    await txn.execute('''
      CREATE TABLE user_estates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        estate_id TEXT NOT NULL,
        assigned_at INTEGER NOT NULL,
        assigned_by TEXT,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
        FOREIGN KEY (estate_id) REFERENCES estates (estate_id) ON DELETE CASCADE,
        UNIQUE (user_id, estate_id)
      )
    ''');
    
    // User Divisions
    await txn.execute('''
      CREATE TABLE user_divisions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        division_id TEXT NOT NULL,
        assigned_at INTEGER NOT NULL,
        assigned_by TEXT,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
        FOREIGN KEY (division_id) REFERENCES divisions (division_id) ON DELETE CASCADE,
        UNIQUE (user_id, division_id)
      )
    ''');
    
    // Area Manager Companies
    await txn.execute('''
      CREATE TABLE area_manager_companies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        company_id TEXT NOT NULL,
        can_view_reports INTEGER DEFAULT 1,
        can_manage_users INTEGER DEFAULT 1,
        can_access_system_logs INTEGER DEFAULT 0,
        can_export_data INTEGER DEFAULT 1,
        assigned_at INTEGER NOT NULL,
        assigned_by TEXT,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
        FOREIGN KEY (company_id) REFERENCES companies (company_id) ON DELETE CASCADE,
        UNIQUE (user_id, company_id)
      )
    ''');
  }
  
  // Harvest/Panen Tables (Mandor Role)
  Future<void> _createHarvestTables(Transaction txn) async {
    // Harvest Records
    await txn.execute('''
      CREATE TABLE harvest_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        harvest_id TEXT UNIQUE NOT NULL,
        panen_number TEXT,
        block_id TEXT NOT NULL,
        harvest_date INTEGER NOT NULL,
        mandor_id TEXT NOT NULL,
        approved_by_id TEXT,
        status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'PKS_RECEIVED', 'PKS_WEIGHED')),
        approval_date INTEGER,
        rejection_reason TEXT,
        approval_notes TEXT,
        required_corrections TEXT,
        adjustment_reason TEXT,
        total_employees INTEGER DEFAULT 0,
        total_tbs INTEGER DEFAULT 0,
        total_weight REAL DEFAULT 0,
        total_brondolan REAL DEFAULT 0,
        average_ripeness TEXT,
        notes TEXT,
        client_timestamp INTEGER,
        device_id TEXT,
        coordinates TEXT,
        pks_weight REAL,
        bjr REAL,
        oer REAL,
        ker REAL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        created_by TEXT,
        updated_by TEXT,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        needs_sync INTEGER DEFAULT 1,
        version INTEGER DEFAULT 1,
        local_version INTEGER DEFAULT 1,
        server_version INTEGER DEFAULT 1,
        conflict_data TEXT,
        is_draft INTEGER DEFAULT 0,
        validation_errors TEXT,
        photo_paths TEXT,
        FOREIGN KEY (block_id) REFERENCES blocks (block_id) ON DELETE RESTRICT,
        FOREIGN KEY (mandor_id) REFERENCES users (user_id) ON DELETE RESTRICT,
        FOREIGN KEY (approved_by_id) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Harvest Employees
    await txn.execute('''
      CREATE TABLE harvest_employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        harvest_id TEXT NOT NULL,
        employee_id TEXT NOT NULL,
        role TEXT,
        tbs_count INTEGER DEFAULT 0,
        weight REAL DEFAULT 0,
        brondolan REAL DEFAULT 0,
        work_hours REAL,
        overtime_hours REAL,
        check_in_time INTEGER,
        check_out_time INTEGER,
        productivity_rate REAL,
        quality_score REAL,
        notes TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        FOREIGN KEY (harvest_id) REFERENCES harvest_records (harvest_id) ON DELETE CASCADE,
        FOREIGN KEY (employee_id) REFERENCES employees (employee_id) ON DELETE RESTRICT,
        UNIQUE (harvest_id, employee_id)
      )
    ''');
    
    // TBS Records
    await txn.execute('''
      CREATE TABLE tbs_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tbs_id TEXT UNIQUE NOT NULL,
        harvest_id TEXT NOT NULL,
        block_id TEXT NOT NULL,
        recorded_by_id TEXT NOT NULL,
        tbs_number TEXT,
        weight REAL NOT NULL,
        ripeness TEXT NOT NULL CHECK (ripeness IN ('MENTAH', 'MATANG', 'LEWAT_MATANG')),
        quality TEXT DEFAULT 'GOOD' CHECK (quality IN ('EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'REJECT')),
        brondolan REAL DEFAULT 0,
        defects TEXT,
        latitude REAL,
        longitude REAL,
        palm_tree_number TEXT,
        collection_time INTEGER NOT NULL,
        transport_time INTEGER,
        photo_path TEXT,
        qr_code TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        FOREIGN KEY (harvest_id) REFERENCES harvest_records (harvest_id) ON DELETE CASCADE,
        FOREIGN KEY (block_id) REFERENCES blocks (block_id) ON DELETE RESTRICT,
        FOREIGN KEY (recorded_by_id) REFERENCES users (user_id) ON DELETE RESTRICT
      )
    ''');
  }
  
  // Gate Check Tables (Satpam Role)
  Future<void> _createGateCheckTables(Transaction txn) async {
    // Gate Check Records
    await txn.execute('''
      CREATE TABLE gate_check_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        gate_check_id TEXT UNIQUE NOT NULL,
        pos_number TEXT NOT NULL,
        company_id TEXT NOT NULL,
        vehicle_plate TEXT NOT NULL,
        driver_name TEXT NOT NULL,
        vehicle_type TEXT NOT NULL,
        vehicle_characteristics TEXT,
        destination_location TEXT NOT NULL,
        load_type TEXT NOT NULL,
        load_volume REAL NOT NULL,
        load_owner TEXT NOT NULL,
        estimated_weight REAL,
        actual_weight REAL,
        do_number TEXT,
        qr_code_data TEXT,
        entry_time INTEGER NOT NULL,
        exit_time INTEGER,
        status TEXT DEFAULT 'ENTERING' CHECK (status IN ('ENTERING', 'INSIDE', 'EXITING', 'EXITED', 'CANCELLED', 'ERROR')),
        passed INTEGER DEFAULT 0,
        validation_notes TEXT,
        notes TEXT,
        created_by TEXT NOT NULL,
        photos TEXT,
        coordinates TEXT,
        client_timestamp INTEGER,
        device_id TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        needs_sync INTEGER DEFAULT 1,
        version INTEGER DEFAULT 1,
        local_version INTEGER DEFAULT 1,
        server_version INTEGER DEFAULT 1,
        conflict_data TEXT,
        harvest_match_status TEXT,
        harvest_reference_id TEXT,
        validation_errors TEXT,
        compliance_score REAL,
        FOREIGN KEY (company_id) REFERENCES companies (company_id) ON DELETE RESTRICT,
        FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT,
        FOREIGN KEY (harvest_reference_id) REFERENCES harvest_records (harvest_id) ON DELETE SET NULL
      )
    ''');
    
    // Gate Check Stats
    await txn.execute('''
      CREATE TABLE gate_check_stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        company_id TEXT NOT NULL,
        date INTEGER NOT NULL,
        vehicles_inside INTEGER DEFAULT 0,
        today_entries INTEGER DEFAULT 0,
        today_exits INTEGER DEFAULT 0,
        pending_exit INTEGER DEFAULT 0,
        average_load_time REAL DEFAULT 0,
        compliance_rate REAL DEFAULT 0,
        total_weight_in REAL DEFAULT 0,
        total_weight_out REAL DEFAULT 0,
        violation_count INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        version INTEGER DEFAULT 1,
        FOREIGN KEY (company_id) REFERENCES companies (company_id) ON DELETE CASCADE,
        UNIQUE (company_id, date)
      )
    ''');
    
    // QR Scan History
    await txn.execute('''
      CREATE TABLE qr_scan_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        scan_id TEXT UNIQUE NOT NULL,
        user_id TEXT NOT NULL,
        qr_data TEXT NOT NULL,
        scan_type TEXT NOT NULL CHECK (scan_type IN ('VEHICLE', 'DO', 'TBS', 'EMPLOYEE', 'UNKNOWN')),
        parsed_data TEXT,
        related_record_type TEXT,
        related_record_id TEXT,
        scan_result TEXT NOT NULL CHECK (scan_result IN ('SUCCESS', 'INVALID', 'DUPLICATE', 'ERROR')),
        error_message TEXT,
        location_coordinates TEXT,
        photo_path TEXT,
        scanned_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // Guest Logs (for Satpam Dashboard) - Enhanced for Intent-Based QR System
    await txn.execute('''
      CREATE TABLE guest_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guest_id TEXT UNIQUE NOT NULL,
        guest_name TEXT NOT NULL,
        guest_company TEXT,
        guest_purpose TEXT NOT NULL,
        contact_person TEXT,
        driver_name TEXT,
        destination TEXT,
        entry_time INTEGER,
        exit_time INTEGER,
        vehicle_plate TEXT,
        gate_position TEXT NOT NULL,
        created_by TEXT NOT NULL,
        status TEXT DEFAULT 'INSIDE' CHECK (status IN ('REGISTERED_FOR_ENTRY', 'INSIDE', 'REGISTERED_FOR_EXIT', 'EXITED', 'CANCELLED')),
        generation_intent TEXT CHECK (generation_intent IN ('ENTRY', 'EXIT')),
        notes TEXT,
        photo_path TEXT,
        qr_code_data TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED', 'CONFLICT')),
        FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT
      )
    ''');
    
    // Gate Check Photos (for Photo Documentation)
    await txn.execute('''
      CREATE TABLE gate_check_photos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        photo_id TEXT UNIQUE NOT NULL,
        related_record_type TEXT NOT NULL CHECK (related_record_type IN ('GATE_CHECK', 'GUEST_LOG', 'QR_SCAN')),
        related_record_id TEXT NOT NULL,
        file_path TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        photo_type TEXT NOT NULL CHECK (photo_type IN ('ENTRY', 'EXIT', 'VEHICLE', 'GUEST', 'DOCUMENT', 'QR_CODE')),
        latitude REAL,
        longitude REAL,
        taken_at INTEGER NOT NULL,
        created_by TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        is_uploaded INTEGER DEFAULT 0,
        upload_url TEXT,
        FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT
      )
    ''');
  }
  
  // Sync & Conflict Resolution Tables
  Future<void> _createSyncTables(Transaction txn) async {
    // Sync Queue
    await txn.execute('''
      CREATE TABLE sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        operation_id TEXT UNIQUE NOT NULL,
        operation_type TEXT NOT NULL CHECK (operation_type IN ('CREATE', 'UPDATE', 'DELETE', 'BULK_CREATE', 'BULK_UPDATE')),
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        server_record_id TEXT,
        data TEXT NOT NULL,
        dependencies TEXT,
        priority INTEGER DEFAULT 1,
        retry_count INTEGER DEFAULT 0,
        max_retries INTEGER DEFAULT 3,
        last_error TEXT,
        error_details TEXT,
        created_at INTEGER NOT NULL,
        scheduled_at INTEGER,
        started_at INTEGER,
        completed_at INTEGER,
        user_id TEXT,
        device_id TEXT,
        status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED')),
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // Sync Conflicts
    await txn.execute('''
      CREATE TABLE sync_conflicts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conflict_id TEXT UNIQUE NOT NULL,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        server_record_id TEXT NOT NULL,
        local_data TEXT NOT NULL,
        server_data TEXT NOT NULL,
        conflict_type TEXT NOT NULL CHECK (conflict_type IN ('VERSION_MISMATCH', 'DATA_CONFLICT', 'DELETE_CONFLICT', 'CONSTRAINT_VIOLATION')),
        conflict_fields TEXT,
        resolution_strategy TEXT CHECK (resolution_strategy IN ('LOCAL_WINS', 'SERVER_WINS', 'MERGE', 'MANUAL')),
        resolution_data TEXT,
        resolved_by TEXT,
        resolved_at INTEGER,
        auto_resolvable INTEGER DEFAULT 0,
        user_id TEXT NOT NULL,
        device_id TEXT,
        created_at INTEGER NOT NULL,
        status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'RESOLVED', 'MANUAL_REQUIRED')),
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // Sync Logs
    await txn.execute('''
      CREATE TABLE sync_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        log_id TEXT UNIQUE NOT NULL,
        device_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        operation_type TEXT NOT NULL CHECK (operation_type IN ('FULL_SYNC', 'INCREMENTAL_SYNC', 'PUSH_SYNC', 'PULL_SYNC')),
        table_name TEXT,
        records_processed INTEGER DEFAULT 0,
        records_successful INTEGER DEFAULT 0,
        records_failed INTEGER DEFAULT 0,
        conflicts_detected INTEGER DEFAULT 0,
        conflicts_resolved INTEGER DEFAULT 0,
        sync_started_at INTEGER NOT NULL,
        sync_completed_at INTEGER,
        duration_ms INTEGER,
        status TEXT NOT NULL CHECK (status IN ('STARTED', 'COMPLETED', 'FAILED', 'CANCELLED')),
        error_message TEXT,
        error_details TEXT,
        network_type TEXT,
        battery_level INTEGER,
        data_usage_kb INTEGER,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
  }
  
  // System Tables
  Future<void> _createSystemTables(Transaction txn) async {
    // Notifications
    await txn.execute('''
      CREATE TABLE notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        notification_id TEXT UNIQUE NOT NULL,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        data TEXT,
        priority TEXT DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
        category TEXT,
        channels TEXT,
        is_read INTEGER DEFAULT 0,
        read_at INTEGER,
        is_delivered INTEGER DEFAULT 0,
        delivered_at INTEGER,
        schedule_at INTEGER,
        expires_at INTEGER,
        action_url TEXT,
        related_record_type TEXT,
        related_record_id TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // User Activity Logs
    await txn.execute('''
      CREATE TABLE user_activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        action TEXT NOT NULL,
        entity_type TEXT,
        entity_id TEXT,
        details TEXT,
        metadata TEXT,
        ip_address TEXT,
        user_agent TEXT,
        platform TEXT,
        location_coordinates TEXT,
        timestamp INTEGER NOT NULL,
        session_id TEXT,
        duration_ms INTEGER,
        success INTEGER DEFAULT 1,
        error_message TEXT,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // System Metrics
    await txn.execute('''
      CREATE TABLE system_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        metric_type TEXT NOT NULL,
        metric_name TEXT NOT NULL,
        metric_value REAL NOT NULL,
        metric_unit TEXT,
        device_id TEXT,
        user_id TEXT,
        timestamp INTEGER NOT NULL,
        metadata TEXT,
        created_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // App Settings
    await txn.execute('''
      CREATE TABLE app_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        setting_key TEXT NOT NULL,
        setting_value TEXT,
        setting_type TEXT DEFAULT 'STRING' CHECK (setting_type IN ('STRING', 'INTEGER', 'REAL', 'BOOLEAN', 'JSON')),
        is_encrypted INTEGER DEFAULT 0,
        is_synced INTEGER DEFAULT 0,
        description TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
        UNIQUE (user_id, setting_key)
      )
    ''');
  }
  
  // Create performance indexes
  Future<void> _createIndexes(Transaction txn) async {
    // Authentication indexes
    final authIndexes = [
      'CREATE INDEX idx_users_user_id ON users (user_id)',
      'CREATE INDEX idx_users_username ON users (username)',
      'CREATE INDEX idx_users_role ON users (role)',
      'CREATE INDEX idx_users_company_id ON users (company_id)',
      'CREATE INDEX idx_users_is_active ON users (is_active)',
      'CREATE INDEX idx_users_sync_status ON users (sync_status)',
      'CREATE INDEX idx_jwt_tokens_user_id ON jwt_tokens (user_id)',
      'CREATE INDEX idx_jwt_tokens_device_id ON jwt_tokens (device_id)',
      'CREATE INDEX idx_jwt_tokens_token_type ON jwt_tokens (token_type)',
      'CREATE INDEX idx_jwt_tokens_expires_at ON jwt_tokens (expires_at)',
      'CREATE INDEX idx_user_devices_user_id ON user_devices (user_id)',
      'CREATE INDEX idx_user_devices_device_id ON user_devices (device_id)',
      'CREATE INDEX idx_user_devices_is_authorized ON user_devices (is_authorized)',
    ];
    
    // Master data indexes
    final masterIndexes = [
      'CREATE INDEX idx_companies_company_id ON companies (company_id)',
      'CREATE INDEX idx_companies_code ON companies (code)',
      'CREATE INDEX idx_estates_estate_id ON estates (estate_id)',
      'CREATE INDEX idx_estates_company_id ON estates (company_id)',
      'CREATE INDEX idx_divisions_division_id ON divisions (division_id)',
      'CREATE INDEX idx_divisions_estate_id ON divisions (estate_id)',
      'CREATE INDEX idx_blocks_block_id ON blocks (block_id)',
      'CREATE INDEX idx_blocks_division_id ON blocks (division_id)',
      'CREATE INDEX idx_employees_employee_id ON employees (employee_id)',
      'CREATE INDEX idx_employees_company_id ON employees (company_id)',
    ];
    
    // Harvest indexes
    final harvestIndexes = [
      'CREATE INDEX idx_harvest_records_harvest_id ON harvest_records (harvest_id)',
      'CREATE INDEX idx_harvest_records_block_id ON harvest_records (block_id)',
      'CREATE INDEX idx_harvest_records_mandor_id ON harvest_records (mandor_id)',
      'CREATE INDEX idx_harvest_records_status ON harvest_records (status)',
      'CREATE INDEX idx_harvest_records_harvest_date ON harvest_records (harvest_date)',
      'CREATE INDEX idx_harvest_records_sync_status ON harvest_records (sync_status)',
      'CREATE INDEX idx_harvest_records_needs_sync ON harvest_records (needs_sync)',
      'CREATE INDEX idx_harvest_employees_harvest_id ON harvest_employees (harvest_id)',
      'CREATE INDEX idx_tbs_records_harvest_id ON tbs_records (harvest_id)',
      'CREATE INDEX idx_tbs_records_block_id ON tbs_records (block_id)',
    ];
    
    // Gate check indexes
    final gateCheckIndexes = [
      'CREATE INDEX idx_gate_check_records_gate_check_id ON gate_check_records (gate_check_id)',
      'CREATE INDEX idx_gate_check_records_company_id ON gate_check_records (company_id)',
      'CREATE INDEX idx_gate_check_records_vehicle_plate ON gate_check_records (vehicle_plate)',
      'CREATE INDEX idx_gate_check_records_status ON gate_check_records (status)',
      'CREATE INDEX idx_gate_check_records_entry_time ON gate_check_records (entry_time)',
      'CREATE INDEX idx_gate_check_records_needs_sync ON gate_check_records (needs_sync)',
      'CREATE INDEX idx_qr_scan_history_user_id ON qr_scan_history (user_id)',
      'CREATE INDEX idx_qr_scan_history_scan_type ON qr_scan_history (scan_type)',
      'CREATE INDEX idx_guest_logs_guest_id ON guest_logs (guest_id)',
      'CREATE INDEX idx_guest_logs_status ON guest_logs (status)',
      'CREATE INDEX idx_guest_logs_entry_time ON guest_logs (entry_time)',
      'CREATE INDEX idx_guest_logs_created_by ON guest_logs (created_by)',
      'CREATE INDEX idx_guest_logs_driver_name ON guest_logs (driver_name)',
      'CREATE INDEX idx_guest_logs_destination ON guest_logs (destination)',
      'CREATE INDEX idx_gate_check_photos_related_record ON gate_check_photos (related_record_type, related_record_id)',
      'CREATE INDEX idx_gate_check_photos_photo_type ON gate_check_photos (photo_type)',
      'CREATE INDEX idx_gate_check_photos_taken_at ON gate_check_photos (taken_at)',
    ];
    
    // Sync indexes
    final syncIndexes = [
      'CREATE INDEX idx_sync_queue_status ON sync_queue (status)',
      'CREATE INDEX idx_sync_queue_priority ON sync_queue (priority, created_at)',
      'CREATE INDEX idx_sync_queue_table_name ON sync_queue (table_name)',
      'CREATE INDEX idx_sync_conflicts_status ON sync_conflicts (status)',
      'CREATE INDEX idx_sync_logs_user_id ON sync_logs (user_id)',
      'CREATE INDEX idx_sync_logs_operation_type ON sync_logs (operation_type)',
    ];
    
    // System indexes
    final systemIndexes = [
      'CREATE INDEX idx_notifications_user_id ON notifications (user_id)',
      'CREATE INDEX idx_notifications_is_read ON notifications (is_read)',
      'CREATE INDEX idx_user_activity_logs_user_id ON user_activity_logs (user_id)',
      'CREATE INDEX idx_user_activity_logs_timestamp ON user_activity_logs (timestamp)',
      'CREATE INDEX idx_app_settings_user_id ON app_settings (user_id)',
      'CREATE INDEX idx_app_settings_setting_key ON app_settings (setting_key)',
    ];
    
    // Execute all indexes
    final allIndexes = [
      ...authIndexes,
      ...masterIndexes, 
      ...harvestIndexes,
      ...gateCheckIndexes,
      ...syncIndexes,
      ...systemIndexes,
    ];
    
    for (String indexSql in allIndexes) {
      await txn.execute(indexSql);
    }
  }
  
  // Create views for complex queries
  Future<void> _createViews(Transaction txn) async {
    // User Details View
    await txn.execute('''
      CREATE VIEW user_details_view AS
      SELECT 
        u.user_id,
        u.username,
        u.full_name,
        u.role,
        u.email,
        u.phone,
        u.is_active,
        c.name as company_name,
        c.company_id,
        u.reporting_to_area_manager_id,
        u.created_at,
        u.last_login_at
      FROM users u
      LEFT JOIN companies c ON u.company_id = c.company_id
    ''');
    
    // Sync Status Overview View
    await txn.execute('''
      CREATE VIEW sync_status_overview AS
      SELECT 
        'harvest_records' as table_name,
        COUNT(*) as total_records,
        SUM(CASE WHEN sync_status = 'PENDING' THEN 1 ELSE 0 END) as pending_sync,
        SUM(CASE WHEN sync_status = 'SYNCED' THEN 1 ELSE 0 END) as synced,
        SUM(CASE WHEN sync_status = 'FAILED' THEN 1 ELSE 0 END) as failed_sync,
        SUM(CASE WHEN sync_status = 'CONFLICT' THEN 1 ELSE 0 END) as conflicts
      FROM harvest_records
      UNION ALL
      SELECT 
        'gate_check_records' as table_name,
        COUNT(*) as total_records,
        SUM(CASE WHEN sync_status = 'PENDING' THEN 1 ELSE 0 END) as pending_sync,
        SUM(CASE WHEN sync_status = 'SYNCED' THEN 1 ELSE 0 END) as synced,
        SUM(CASE WHEN sync_status = 'FAILED' THEN 1 ELSE 0 END) as failed_sync,
        SUM(CASE WHEN sync_status = 'CONFLICT' THEN 1 ELSE 0 END) as conflicts
      FROM gate_check_records
      UNION ALL
      SELECT 
        'guest_logs' as table_name,
        COUNT(*) as total_records,
        SUM(CASE WHEN sync_status = 'PENDING' THEN 1 ELSE 0 END) as pending_sync,
        SUM(CASE WHEN sync_status = 'SYNCED' THEN 1 ELSE 0 END) as synced,
        SUM(CASE WHEN sync_status = 'FAILED' THEN 1 ELSE 0 END) as failed_sync,
        SUM(CASE WHEN sync_status = 'CONFLICT' THEN 1 ELSE 0 END) as conflicts
      FROM guest_logs
    ''');
  }
  
  // Database upgrade handler
  Future<void> _upgradeDatabase(Database db, int oldVersion, int newVersion) async {
    _logger.i('Upgrading database from version $oldVersion to $newVersion');
    
    if (oldVersion < 2) {
      // Migration from v1 to v2 - recreate with enhanced schema
      await db.transaction((txn) async {
        // Drop old tables if they exist
        await txn.execute('DROP TABLE IF EXISTS harvest');
        await txn.execute('DROP TABLE IF EXISTS harvest_workers');
        await txn.execute('DROP TABLE IF EXISTS gate_checks');
        
        // Create new enhanced tables
        await _createEnhancedTables(db, newVersion);
      });
    }
    
    if (oldVersion < 3) {
      // Migration from v2 to v3 - add guest logs and photo storage
      await db.transaction((txn) async {
        // Add guest logs table
        await txn.execute('''
          CREATE TABLE IF NOT EXISTS guest_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            guest_id TEXT UNIQUE NOT NULL,
            guest_name TEXT NOT NULL,
            guest_company TEXT,
            guest_purpose TEXT NOT NULL,
            contact_person TEXT,
            driver_name TEXT,
            entry_time INTEGER NOT NULL,
            exit_time INTEGER,
            vehicle_plate TEXT,
            gate_position TEXT NOT NULL,
            created_by TEXT NOT NULL,
            status TEXT DEFAULT 'INSIDE' CHECK (status IN ('REGISTERED_FOR_ENTRY', 'INSIDE', 'REGISTERED_FOR_EXIT', 'EXITED', 'CANCELLED')),
            notes TEXT,
            photo_path TEXT,
            qr_code_data TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            synced_at INTEGER,
            sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED', 'CONFLICT')),
            FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT
          )
        ''');
        
        // Add gate check photos table
        await txn.execute('''
          CREATE TABLE IF NOT EXISTS gate_check_photos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            photo_id TEXT UNIQUE NOT NULL,
            related_record_type TEXT NOT NULL CHECK (related_record_type IN ('GATE_CHECK', 'GUEST_LOG', 'QR_SCAN')),
            related_record_id TEXT NOT NULL,
            file_path TEXT NOT NULL,
            file_name TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            photo_type TEXT NOT NULL CHECK (photo_type IN ('ENTRY', 'EXIT', 'VEHICLE', 'GUEST', 'DOCUMENT', 'QR_CODE')),
            latitude REAL,
            longitude REAL,
            taken_at INTEGER NOT NULL,
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            synced_at INTEGER,
            sync_status TEXT DEFAULT 'PENDING',
            is_uploaded INTEGER DEFAULT 0,
            upload_url TEXT,
            FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT
          )
        ''');
        
        // Add indexes for new tables
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_guest_id ON guest_logs (guest_id)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_status ON guest_logs (status)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_entry_time ON guest_logs (entry_time)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_created_by ON guest_logs (created_by)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_driver_name ON guest_logs (driver_name)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_destination ON guest_logs (destination)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_gate_check_photos_related_record ON gate_check_photos (related_record_type, related_record_id)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_gate_check_photos_photo_type ON gate_check_photos (photo_type)');
        await txn.execute('CREATE INDEX IF NOT EXISTS idx_gate_check_photos_taken_at ON gate_check_photos (taken_at)');
        
        _logger.i('Successfully upgraded to database version 3');
      });
    }

    if (oldVersion < 4) {
      // Migration from v3 to v4 - add driver_name column to guest_logs
      await db.transaction((txn) async {
        try {
          // Add driver_name column to existing guest_logs table
          await txn.execute('ALTER TABLE guest_logs ADD COLUMN driver_name TEXT');
          _logger.i('Added driver_name column to guest_logs table');
        } catch (e) {
          // Column might already exist, check if it's a "duplicate column" error
          if (!e.toString().contains('duplicate column name')) {
            _logger.w('Error adding driver_name column to guest_logs', error: e);
            rethrow;
          } else {
            _logger.i('driver_name column already exists in guest_logs table');
          }
        }

        // Add index for driver_name column for better query performance
        try {
          await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_driver_name ON guest_logs (driver_name)');
          _logger.i('Created index for driver_name column');
        } catch (e) {
          _logger.w('Error creating index for driver_name column', error: e);
        }
        
        _logger.i('Successfully upgraded to database version 4');
      });
    }

    if (oldVersion < 5) {
      // Migration from v4 to v5 - add username column to gate_check_records and guest_logs
      await db.transaction((txn) async {
        try {
          // Add username column to gate_check_records table
          await txn.execute('ALTER TABLE gate_check_records ADD COLUMN username TEXT');
          _logger.i('Added username column to gate_check_records table');
        } catch (e) {
          // Column might already exist, check if it's a "duplicate column" error
          if (!e.toString().contains('duplicate column name')) {
            _logger.w('Error adding username column to gate_check_records', error: e);
            rethrow;
          } else {
            _logger.i('username column already exists in gate_check_records table');
          }
        }

        try {
          // Add username column to guest_logs table
          await txn.execute('ALTER TABLE guest_logs ADD COLUMN username TEXT');
          _logger.i('Added username column to guest_logs table');
        } catch (e) {
          // Column might already exist, check if it's a "duplicate column" error
          if (!e.toString().contains('duplicate column name')) {
            _logger.w('Error adding username column to guest_logs', error: e);
            rethrow;
          } else {
            _logger.i('username column already exists in guest_logs table');
          }
        }

        // Add indexes for username columns for better query performance
        try {
          await txn.execute('CREATE INDEX IF NOT EXISTS idx_gate_check_records_username ON gate_check_records (username)');
          await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_username ON guest_logs (username)');
          _logger.i('Created indexes for username columns');
        } catch (e) {
          _logger.w('Error creating indexes for username columns', error: e);
        }
        
        _logger.i('Successfully upgraded to database version 5 - added username tracking');
      });
    }

    if (oldVersion < 6) {
      // Migration from v5 to v6 - add destination column to guest_logs table
      await db.transaction((txn) async {
        try {
          // Add destination column to guest_logs table
          await txn.execute('ALTER TABLE guest_logs ADD COLUMN destination TEXT');
          _logger.i('Added destination column to guest_logs table');
        } catch (e) {
          // Column might already exist, check if it's a "duplicate column" error
          if (!e.toString().contains('duplicate column name')) {
            _logger.w('Error adding destination column to guest_logs', error: e);
            rethrow;
          } else {
            _logger.i('destination column already exists in guest_logs table');
          }
        }

        // Add index for destination column for better query performance
        try {
          await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_destination ON guest_logs (destination)');
          _logger.i('Created index for destination column');
        } catch (e) {
          _logger.w('Error creating index for destination column', error: e);
        }
        
        _logger.i('Successfully upgraded to database version 6 - added destination column to guest_logs');
      });
    }

    if (oldVersion < 7) {
      // Migration from v6 to v7 - Enhanced Intent-Based QR System Support
      await db.transaction((txn) async {
        try {
          // Add generation_intent column to guest_logs table
          await txn.execute('ALTER TABLE guest_logs ADD COLUMN generation_intent TEXT CHECK (generation_intent IN (\'ENTRY\', \'EXIT\'))');
          _logger.i('Added generation_intent column to guest_logs table');
        } catch (e) {
          if (!e.toString().contains('duplicate column name')) {
            _logger.w('Error adding generation_intent column to guest_logs', error: e);
            rethrow;
          } else {
            _logger.i('generation_intent column already exists in guest_logs table');
          }
        }

        // Update status column constraint to include new statuses for intent-based QR
        // Note: SQLite doesn't support ALTER COLUMN, so we need to recreate the table
        try {
          // Create temporary table with new schema
          await txn.execute('''
            CREATE TABLE guest_logs_temp (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              guest_id TEXT UNIQUE NOT NULL,
              guest_name TEXT NOT NULL,
              guest_company TEXT,
              guest_purpose TEXT NOT NULL,
              contact_person TEXT,
              driver_name TEXT,
              destination TEXT,
              entry_time INTEGER,
              exit_time INTEGER,
              vehicle_plate TEXT,
              gate_position TEXT NOT NULL,
              created_by TEXT NOT NULL,
              status TEXT DEFAULT 'INSIDE' CHECK (status IN ('REGISTERED_FOR_ENTRY', 'INSIDE', 'REGISTERED_FOR_EXIT', 'EXITED', 'CANCELLED')),
              generation_intent TEXT CHECK (generation_intent IN ('ENTRY', 'EXIT')),
              notes TEXT,
              photo_path TEXT,
              qr_code_data TEXT,
              username TEXT,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL,
              synced_at INTEGER,
              sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED', 'CONFLICT')),
              FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE RESTRICT
            )
          ''');
          
          // Get existing column names to handle migration safely
          List<Map<String, Object?>> columnInfo = await txn.rawQuery('PRAGMA table_info(guest_logs)');
          Set<String> existingColumns = columnInfo.map((col) => col['name'] as String).toSet();
          _logger.d('Existing guest_logs columns: $existingColumns');

          // Copy data from old table to new table - only copy columns that exist in both tables
          List<String> columnsToSelect = [];
          List<String> columnsToInsert = [];
          
          // Define mapping of old columns to new columns with defaults for missing ones
          Map<String, String> columnMapping = {
            'id': 'id',
            'guest_id': 'guest_id', 
            'guest_name': 'guest_name',
            'guest_company': 'guest_company',
            'guest_purpose': 'guest_purpose',
            'contact_person': 'contact_person',
            'driver_name': 'driver_name',
            'entry_time': 'entry_time',
            'exit_time': 'exit_time', 
            'vehicle_plate': 'vehicle_plate',
            'gate_position': 'gate_position',
            'created_by': 'created_by',
            'notes': 'notes',
            'created_at': 'created_at',
            'updated_at': 'updated_at',
            'synced_at': 'synced_at',
            'sync_status': 'sync_status',
          };
          
          // Handle columns that might not exist in old table
          Map<String, String> defaultValues = {
            'destination': "''",
            'status': "CASE WHEN status IN ('REGISTERED_FOR_ENTRY', 'INSIDE', 'REGISTERED_FOR_EXIT', 'EXITED', 'CANCELLED') THEN status ELSE 'INSIDE' END",
            'generation_intent': 'NULL',
            'photo_path': 'NULL',
            'qr_code_data': 'NULL', 
            'username': 'NULL',
          };
          
          // Build SELECT and INSERT column lists
          for (String newCol in ['id', 'guest_id', 'guest_name', 'guest_company', 'guest_purpose', 'contact_person',
                                'driver_name', 'destination', 'entry_time', 'exit_time', 'vehicle_plate', 'gate_position',
                                'created_by', 'status', 'generation_intent', 'notes', 'photo_path', 'qr_code_data',
                                'username', 'created_at', 'updated_at', 'synced_at', 'sync_status']) {
            columnsToInsert.add(newCol);
            
            if (columnMapping.containsKey(newCol) && existingColumns.contains(columnMapping[newCol]!)) {
              // Handle special case for status column - need to convert old values to new schema
              if (newCol == 'status') {
                columnsToSelect.add('${defaultValues[newCol]} as $newCol');
              } else {
                columnsToSelect.add(columnMapping[newCol]!);
              }
            } else if (defaultValues.containsKey(newCol)) {
              columnsToSelect.add('${defaultValues[newCol]} as $newCol');
            } else {
              columnsToSelect.add('NULL as $newCol');
            }
          }
          
          String insertSQL = '''
            INSERT INTO guest_logs_temp (${columnsToInsert.join(', ')})
            SELECT ${columnsToSelect.join(', ')}
            FROM guest_logs
          ''';
          
          _logger.d('Migration SQL: $insertSQL');
          await txn.execute(insertSQL);
          
          // Drop old table and rename new table
          await txn.execute('DROP TABLE guest_logs');
          await txn.execute('ALTER TABLE guest_logs_temp RENAME TO guest_logs');
          
          _logger.i('Successfully updated guest_logs table schema for intent-based QR system');
        } catch (e) {
          _logger.w('Error updating guest_logs table schema', error: e);
          // Continue with partial migration if table recreation fails
        }

        // Add indexes for new columns
        try {
          await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_generation_intent ON guest_logs (generation_intent)');
          await txn.execute('CREATE INDEX IF NOT EXISTS idx_guest_logs_status_intent ON guest_logs (status, generation_intent)');
          _logger.i('Created indexes for intent-based QR system');
        } catch (e) {
          _logger.w('Error creating indexes for intent-based QR system', error: e);
        }
        
        _logger.i('Successfully upgraded to database version 7 - Intent-Based QR System support');
      });
    }

    if (oldVersion < 8) {
      // Migration from v7 to v8 - Enhanced Gate Check Sync System
      final migration = GateCheckSyncMigrationV8();
      await migration.migrate(db);
      _logger.i('Successfully upgraded to database version 8 - Enhanced Gate Check Sync System');
    }
  }
  
  // Database open handler
  Future<void> _onOpenDatabase(Database db) async {
    _logger.d('Enhanced database opened successfully');
    
    try {
      // Execute PRAGMA statements using rawQuery for sqflite compatibility
      // Note: Some PRAGMA statements may not work on all SQLite versions
      
      // Enable foreign keys
      try {
        await db.rawQuery('PRAGMA foreign_keys = ON');
        _logger.d('Foreign keys enabled');
      } catch (e) {
        _logger.w('Failed to enable foreign keys', error: e);
      }
      
      // Set journal mode to WAL for better performance
      try {
        final result = await db.rawQuery('PRAGMA journal_mode = WAL');
        _logger.d('Journal mode set to WAL: $result');
      } catch (e) {
        _logger.w('Failed to set WAL journal mode', error: e);
        // Try fallback journal mode
        try {
          await db.rawQuery('PRAGMA journal_mode = DELETE');
          _logger.d('Fallback to DELETE journal mode');
        } catch (fallbackError) {
          _logger.w('Failed to set any journal mode', error: fallbackError);
        }
      }
      
      // Set synchronous mode for performance
      try {
        await db.rawQuery('PRAGMA synchronous = NORMAL');
        _logger.d('Synchronous mode set to NORMAL');
      } catch (e) {
        _logger.w('Failed to set synchronous mode', error: e);
      }
      
      // Increase cache size for better performance
      try {
        await db.rawQuery('PRAGMA cache_size = 10000');
        _logger.d('Cache size set to 10000 pages');
      } catch (e) {
        _logger.w('Failed to set cache size', error: e);
      }
      
      // Store temporary tables in memory
      try {
        await db.rawQuery('PRAGMA temp_store = MEMORY');
        _logger.d('Temp store set to MEMORY');
      } catch (e) {
        _logger.w('Failed to set temp store', error: e);
      }
      
      _logger.i('Database PRAGMA configuration completed');
    } catch (e) {
      _logger.e('Critical error during database configuration', error: e);
      // Don't rethrow - allow database to continue functioning
    }
  }
  
  // =============================================================================
  // ENHANCED DATABASE OPERATIONS
  // =============================================================================
  
  // Generic insert with conflict resolution
  Future<String> insertWithId(String table, Map<String, dynamic> values) async {
    try {
      final db = await database;
      
      // Special handling for guest_logs table which uses AUTOINCREMENT
      if (table == 'guest_logs') {
        // Don't set manual ID for guest_logs, let AUTOINCREMENT handle it
        values['created_at'] = DateTime.now().millisecondsSinceEpoch;
        values['updated_at'] = DateTime.now().millisecondsSinceEpoch;
        
        final insertedId = await db.insert(table, values, conflictAlgorithm: ConflictAlgorithm.replace);
        _logger.d('Inserted record into $table with auto-generated ID: $insertedId');
        
        // Return the guest_id (UUID) for business logic references
        return values['guest_id'] as String;
      } else {
        // For other tables, use UUID as before
        final id = _uuid.v4();
        values['id'] = id;
        values['created_at'] = DateTime.now().millisecondsSinceEpoch;
        values['updated_at'] = DateTime.now().millisecondsSinceEpoch;
        
        await db.insert(table, values, conflictAlgorithm: ConflictAlgorithm.replace);
        _logger.d('Inserted record into $table with ID: $id');
        return id;
      }
    } catch (e) {
      _logger.e('Error inserting into $table', error: e);
      rethrow;
    }
  }
  
  // Batch insert for performance
  Future<List<String>> batchInsert(String table, List<Map<String, dynamic>> valuesList) async {
    try {
      final db = await database;
      final batch = db.batch();
      final ids = <String>[];
      
      for (var values in valuesList) {
        final id = _uuid.v4();
        values['id'] = id;
        values['created_at'] = DateTime.now().millisecondsSinceEpoch;
        values['updated_at'] = DateTime.now().millisecondsSinceEpoch;
        
        batch.insert(table, values, conflictAlgorithm: ConflictAlgorithm.replace);
        ids.add(id);
      }
      
      await batch.commit(noResult: true);
      _logger.d('Batch inserted ${valuesList.length} records into $table');
      return ids;
    } catch (e) {
      _logger.e('Error batch inserting into $table', error: e);
      rethrow;
    }
  }
  
  // Update with version control
  Future<int> updateWithVersion(String table, Map<String, dynamic> values, String whereClause, List<dynamic> whereArgs) async {
    try {
      final db = await database;
      values['updated_at'] = DateTime.now().millisecondsSinceEpoch;
      
      // Increment local version for conflict resolution
      if (values.containsKey('local_version')) {
        values['local_version'] = (values['local_version'] as int? ?? 1) + 1;
      }
      
      final count = await db.update(table, values, where: whereClause, whereArgs: whereArgs);
      _logger.d('Updated $count records in $table');
      return count;
    } catch (e) {
      _logger.e('Error updating $table', error: e);
      rethrow;
    }
  }
  
  // Soft delete (mark as inactive)
  Future<int> softDelete(String table, String whereClause, List<dynamic> whereArgs) async {
    try {
      final db = await database;
      final values = {
        'is_active': 0,
        'updated_at': DateTime.now().millisecondsSinceEpoch,
      };
      
      final count = await db.update(table, values, where: whereClause, whereArgs: whereArgs);
      _logger.d('Soft deleted $count records from $table');
      return count;
    } catch (e) {
      _logger.e('Error soft deleting from $table', error: e);
      rethrow;
    }
  }
  
  // =============================================================================
  // ROLE-SPECIFIC DATABASE OPERATIONS
  // =============================================================================
  
  // Mandor Operations
  Future<String> createHarvestRecord(Map<String, dynamic> harvestData) async {
    final harvestId = _uuid.v4();
    harvestData['harvest_id'] = harvestId;
    harvestData['status'] = 'PENDING';
    harvestData['sync_status'] = 'PENDING';
    harvestData['needs_sync'] = 1;
    
    await insertWithId('harvest_records', harvestData);
    
    // Add to sync queue
    await addToSyncQueue(
      operationType: 'CREATE',
      tableName: 'harvest_records',
      recordId: harvestId,
      data: harvestData,
      priority: 2, // High priority for harvest data
    );
    
    return harvestId;
  }
  
  Future<void> addHarvestEmployee(String harvestId, Map<String, dynamic> employeeData) async {
    employeeData['harvest_id'] = harvestId;
    await insertWithId('harvest_employees', employeeData);
  }
  
  Future<String> createTBSRecord(Map<String, dynamic> tbsData) async {
    final tbsId = _uuid.v4();
    tbsData['tbs_id'] = tbsId;
    await insertWithId('tbs_records', tbsData);
    return tbsId;
  }
  
  Future<List<Map<String, dynamic>>> getHarvestRecordsByMandor(String mandorId) async {
    return await query(
      'harvest_records',
      where: 'mandor_id = ? AND is_active = 1',
      whereArgs: [mandorId],
      orderBy: 'harvest_date DESC',
    );
  }
  
  // Satpam Operations
  Future<String> createGateCheckRecord(Map<String, dynamic> gateCheckData, {String? username}) async {
    final gateCheckId = _uuid.v4();
    gateCheckData['gate_check_id'] = gateCheckId;
    gateCheckData['status'] = 'ENTERING';
    gateCheckData['sync_status'] = 'PENDING';
    gateCheckData['needs_sync'] = 1;
    
    // Add username for audit trail
    if (username != null) {
      gateCheckData['username'] = username;
    }
    
    await insertWithId('gate_check_records', gateCheckData);
    
    // Add to sync queue
    await addToSyncQueue(
      operationType: 'CREATE',
      tableName: 'gate_check_records',
      recordId: gateCheckId,
      data: gateCheckData,
      priority: 2,
    );
    
    return gateCheckId;
  }
  
  Future<void> updateGateCheckExit(String gateCheckId, Map<String, dynamic> exitData) async {
    exitData['exit_time'] = DateTime.now().millisecondsSinceEpoch;
    exitData['status'] = 'EXITED';
    exitData['needs_sync'] = 1;
    
    await updateWithVersion(
      'gate_check_records',
      exitData,
      'gate_check_id = ?',
      [gateCheckId],
    );
  }
  
  Future<String> recordQRScan(String userId, Map<String, dynamic> scanData) async {
    final scanId = _uuid.v4();
    scanData['scan_id'] = scanId;
    scanData['user_id'] = userId;
    scanData['scanned_at'] = DateTime.now().millisecondsSinceEpoch;
    
    await insertWithId('qr_scan_history', scanData);
    return scanId;
  }
  
  Future<List<Map<String, dynamic>>> getGateCheckRecordsByCompany(String companyId) async {
    return await query(
      'gate_check_records',
      where: 'company_id = ?',
      whereArgs: [companyId],
      orderBy: 'entry_time DESC',
    );
  }
  
  Future<List<Map<String, dynamic>>> getActiveVehiclesInGate(String companyId) async {
    return await query(
      'gate_check_records',
      where: 'company_id = ? AND status IN (?, ?)',
      whereArgs: [companyId, 'ENTERING', 'INSIDE'],
      orderBy: 'entry_time ASC',
    );
  }
  
  // Guest Log Operations (for Satpam Dashboard) - Enhanced for Intent-Based QR System
  Future<String> createGuestLog(Map<String, dynamic> guestData, {String? username}) async {
    final guestId = _uuid.v4();
    guestData['guest_id'] = guestId;
    
    // Don't override status if it's already set (for intent-based system)
    if (!guestData.containsKey('status')) {
      guestData['status'] = 'INSIDE'; // Default fallback only
    }
    
    guestData['sync_status'] = 'PENDING';
    
    // Don't override entry_time if it's already set (for intent-based system)
    if (!guestData.containsKey('entry_time')) {
      guestData['entry_time'] = DateTime.now().millisecondsSinceEpoch; // Default fallback only
    }
    
    // Add username for audit trail
    if (username != null) {
      guestData['username'] = username;
    }
    
    await insertWithId('guest_logs', guestData);
    
    // Add to sync queue
    await addToSyncQueue(
      operationType: 'CREATE',
      tableName: 'guest_logs',
      recordId: guestId,
      data: guestData,
      priority: 2,
    );
    
    return guestId;
  }

  // Update guest log with exit information
  Future<void> updateGuestLogExit(String guestId, Map<String, dynamic> exitData) async {
    try {
      final db = await database;
      
      // Add timestamp for exit
      exitData['exit_time'] = DateTime.now().millisecondsSinceEpoch;
      exitData['updated_at'] = DateTime.now().millisecondsSinceEpoch;
      
      await db.update(
        'guest_logs',
        exitData,
        where: 'guest_id = ?',
        whereArgs: [guestId],
      );
      
      _logger.d('Guest log updated for exit: $guestId');
    } catch (e) {
      _logger.e('Error updating guest log exit', error: e);
      rethrow;
    }
  }
  
  Future<List<Map<String, dynamic>>> getRecentGuestLogs({int limit = 10}) async {
    return await query(
      'guest_logs',
      orderBy: 'created_at DESC',
      limit: limit,
    );
  }
  
  Future<List<Map<String, dynamic>>> getActiveGuests() async {
    return await query(
      'guest_logs',
      where: 'status = ?',
      whereArgs: ['INSIDE'],
      orderBy: 'entry_time ASC',
    );
  }
  
  // Photo Storage Operations
  Future<String> storeGateCheckPhoto({
    required String relatedRecordType,
    required String relatedRecordId,
    required String filePath,
    required String fileName,
    required int fileSize,
    required String photoType,
    required String createdBy,
    double? latitude,
    double? longitude,
  }) async {
    final photoId = _uuid.v4();
    
    final photoData = {
      'photo_id': photoId,
      'related_record_type': relatedRecordType,
      'related_record_id': relatedRecordId,
      'file_path': filePath,
      'file_name': fileName,
      'file_size': fileSize,
      'photo_type': photoType,
      'latitude': latitude,
      'longitude': longitude,
      'taken_at': DateTime.now().millisecondsSinceEpoch,
      'created_by': createdBy,
      'sync_status': 'PENDING',
      'is_uploaded': 0,
    };
    
    await insertWithId('gate_check_photos', photoData);
    return photoId;
  }
  
  Future<List<Map<String, dynamic>>> getPhotosForRecord(String recordType, String recordId) async {
    return await query(
      'gate_check_photos',
      where: 'related_record_type = ? AND related_record_id = ?',
      whereArgs: [recordType, recordId],
      orderBy: 'taken_at ASC',
    );
  }
  
  // =============================================================================
  // SYNC MANAGEMENT
  // =============================================================================
  
  Future<void> addToSyncQueue({
    required String operationType,
    required String tableName,
    required String recordId,
    required Map<String, dynamic> data,
    int priority = 1,
    String? userId,
  }) async {
    final operationId = _uuid.v4();
    await insertWithId('sync_queue', {
      'operation_id': operationId,
      'operation_type': operationType,
      'table_name': tableName,
      'record_id': recordId,
      'data': jsonEncode(data),
      'priority': priority,
      'user_id': userId,
      'device_id': await _getDeviceId(),
      'status': 'PENDING',
    });
  }
  
  Future<List<Map<String, dynamic>>> getPendingSyncOperations({int limit = 50}) async {
    return await query(
      'sync_queue',
      where: 'status = ?',
      whereArgs: ['PENDING'],
      orderBy: 'priority DESC, created_at ASC',
      limit: limit,
    );
  }
  
  Future<void> markSyncOperationCompleted(String operationId, {String? serverRecordId}) async {
    await updateWithVersion('sync_queue', {
      'status': 'COMPLETED',
      'completed_at': DateTime.now().millisecondsSinceEpoch,
      'server_record_id': serverRecordId,
    }, 'operation_id = ?', [operationId]);
  }
  
  Future<void> markSyncOperationFailed(String operationId, String error) async {
    await rawExecute(
      'UPDATE sync_queue SET retry_count = retry_count + 1, last_error = ?, status = ?, scheduled_at = ? WHERE operation_id = ?',
      [error, 'FAILED', DateTime.now().add(const Duration(minutes: 5)).millisecondsSinceEpoch, operationId],
    );
  }
  
  Future<void> createSyncConflict({
    required String tableName,
    required String recordId,
    required String serverRecordId,
    required Map<String, dynamic> localData,
    required Map<String, dynamic> serverData,
    required String conflictType,
    required String userId,
  }) async {
    final conflictId = _uuid.v4();
    await insertWithId('sync_conflicts', {
      'conflict_id': conflictId,
      'table_name': tableName,
      'record_id': recordId,
      'server_record_id': serverRecordId,
      'local_data': jsonEncode(localData),
      'server_data': jsonEncode(serverData),
      'conflict_type': conflictType,
      'user_id': userId,
      'device_id': await _getDeviceId(),
      'status': 'PENDING',
    });
  }
  
  Future<List<Map<String, dynamic>>> getPendingConflicts({String? userId}) async {
    final where = userId != null ? 'status = ? AND user_id = ?' : 'status = ?';
    final whereArgs = userId != null ? ['PENDING', userId] : ['PENDING'];
    
    return await query(
      'sync_conflicts',
      where: where,
      whereArgs: whereArgs,
      orderBy: 'created_at ASC',
    );
  }
  
  // =============================================================================
  // AUTHENTICATION & SECURITY
  // =============================================================================
  
  Future<void> storeJWTToken({
    required String userId,
    required String tokenType,
    required String tokenHash,
    required String deviceId,
    required String deviceFingerprint,
    required DateTime expiresAt,
    String? appVersion,
  }) async {
    await insertWithId('jwt_tokens', {
      'user_id': userId,
      'token_type': tokenType,
      'token_hash': tokenHash,
      'device_id': deviceId,
      'device_fingerprint': deviceFingerprint,
      'expires_at': expiresAt.millisecondsSinceEpoch,
      'app_version': appVersion,
      'last_used_at': DateTime.now().millisecondsSinceEpoch,
    });
  }
  
  Future<Map<String, dynamic>?> getValidJWTToken(String userId, String tokenType) async {
    final tokens = await query(
      'jwt_tokens',
      where: 'user_id = ? AND token_type = ? AND is_active = 1 AND is_revoked = 0 AND expires_at > ?',
      whereArgs: [userId, tokenType, DateTime.now().millisecondsSinceEpoch],
      orderBy: 'created_at DESC',
      limit: 1,
    );
    
    return tokens.isNotEmpty ? tokens.first : null;
  }
  
  Future<void> revokeJWTTokens(String userId, {String? tokenType}) async {
    final where = tokenType != null ? 'user_id = ? AND token_type = ?' : 'user_id = ?';
    final whereArgs = tokenType != null ? [userId, tokenType] : [userId];
    
    await updateWithVersion('jwt_tokens', {
      'is_revoked': 1,
      'revoked_at': DateTime.now().millisecondsSinceEpoch,
    }, where, whereArgs);
  }
  
  Future<void> logSecurityEvent({
    String? userId,
    required String eventType,
    required String severity,
    required String description,
    Map<String, dynamic>? metadata,
    String? deviceId,
  }) async {
    await insertWithId('security_events', {
      'user_id': userId,
      'device_id': deviceId ?? await _getDeviceId(),
      'event_type': eventType,
      'severity': severity,
      'description': description,
      'metadata': metadata != null ? jsonEncode(metadata) : null,
      'platform': 'FLUTTER',
      'occurred_at': DateTime.now().millisecondsSinceEpoch,
    });
  }
  
  // =============================================================================
  // UTILITY METHODS
  // =============================================================================
  
  Future<String> _getDeviceId() async {
    // This should be implemented to return the actual device ID
    // For now, return a placeholder
    return 'flutter-device-${DateTime.now().millisecondsSinceEpoch}';
  }
  
  // Generic database operations (inherited from original)
  Future<int> insert(String table, Map<String, dynamic> values) async {
    try {
      final db = await database;
      final id = await db.insert(table, values, conflictAlgorithm: ConflictAlgorithm.replace);
      _logger.d('Inserted record into $table with ID: $id');
      return id;
    } catch (e) {
      _logger.e('Error inserting into $table', error: e);
      rethrow;
    }
  }
  
  Future<int> update(String table, Map<String, dynamic> values, String whereClause, List<dynamic> whereArgs) async {
    try {
      final db = await database;
      final count = await db.update(table, values, where: whereClause, whereArgs: whereArgs);
      _logger.d('Updated $count records in $table');
      return count;
    } catch (e) {
      _logger.e('Error updating $table', error: e);
      rethrow;
    }
  }
  
  Future<int> delete(String table, String whereClause, List<dynamic> whereArgs) async {
    try {
      final db = await database;
      final count = await db.delete(table, where: whereClause, whereArgs: whereArgs);
      _logger.d('Deleted $count records from $table');
      return count;
    } catch (e) {
      _logger.e('Error deleting from $table', error: e);
      rethrow;
    }
  }
  
  Future<List<Map<String, dynamic>>> query(
    String table, {
    List<String>? columns,
    String? where,
    List<dynamic>? whereArgs,
    String? orderBy,
    int? limit,
    int? offset,
  }) async {
    try {
      final db = await database;
      return await db.query(
        table,
        columns: columns,
        where: where,
        whereArgs: whereArgs,
        orderBy: orderBy,
        limit: limit,
        offset: offset,
      );
    } catch (e) {
      _logger.e('Error querying $table', error: e);
      rethrow;
    }
  }
  
  Future<List<Map<String, dynamic>>> rawQuery(String sql, [List<dynamic>? arguments]) async {
    try {
      final db = await database;
      return await db.rawQuery(sql, arguments);
    } catch (e) {
      _logger.e('Error executing raw query', error: e);
      rethrow;
    }
  }
  
  Future<void> rawExecute(String sql, [List<dynamic>? arguments]) async {
    try {
      final db = await database;
      await db.execute(sql, arguments);
    } catch (e) {
      _logger.e('Error executing raw SQL', error: e);
      rethrow;
    }
  }
  
  Future<T> transaction<T>(Future<T> Function(Transaction) action) async {
    try {
      final db = await database;
      return await db.transaction(action);
    } catch (e) {
      _logger.e('Error in database transaction', error: e);
      rethrow;
    }
  }
  
  // Database maintenance and statistics
  Future<Map<String, dynamic>> getDatabaseStats() async {
    final stats = <String, dynamic>{};
    
    try {
      final tables = [
        'users', 'companies', 'estates', 'divisions', 'blocks', 'employees',
        'harvest_records', 'harvest_employees', 'tbs_records',
        'gate_check_records', 'gate_check_stats', 'qr_scan_history',
        'guest_logs', 'gate_check_photos',
        'sync_queue', 'sync_conflicts', 'notifications'
      ];
      
      for (final table in tables) {
        final count = await rawQuery('SELECT COUNT(*) as count FROM $table');
        stats[table] = count.first['count'];
      }
      
      final pendingSync = await rawQuery('SELECT COUNT(*) as count FROM sync_queue WHERE status = ?', ['PENDING']);
      stats['pending_sync'] = pendingSync.first['count'];
      
      final conflicts = await rawQuery('SELECT COUNT(*) as count FROM sync_conflicts WHERE status = ?', ['PENDING']);
      stats['pending_conflicts'] = conflicts.first['count'];
      
      final dbPath = await getDatabasePath();
      final file = File(dbPath);
      if (await file.exists()) {
        stats['database_size_kb'] = (await file.length()) ~/ 1024;
      }
      
    } catch (e) {
      stats['error'] = e.toString();
    }
    
    return stats;
  }
  
  Future<String> getDatabasePath() async {
    final Directory documentsDirectory = await getApplicationDocumentsDirectory();
    return path.join(documentsDirectory.path, 'agrinova_v2.db');
  }
  
  Future<void> closeDatabase() async {
    if (_database != null) {
      await _database!.close();
      _database = null;
      _logger.i('Enhanced database closed');
    }
  }
  
  Future<void> deleteDatabase() async {
    await closeDatabase();
    final dbPath = await getDatabasePath();
    final file = File(dbPath);
    if (await file.exists()) {
      await file.delete();
      _logger.i('Enhanced database file deleted');
    }
  }
  
  // Clear user data (for logout)
  Future<void> clearUserData(String userId) async {
    final db = await database;
    await db.transaction((txn) async {
      await txn.delete('harvest_records', where: 'mandor_id = ?', whereArgs: [userId]);
      await txn.delete('gate_check_records', where: 'created_by = ?', whereArgs: [userId]);
      await txn.delete('guest_logs', where: 'created_by = ?', whereArgs: [userId]);
      await txn.delete('gate_check_photos', where: 'created_by = ?', whereArgs: [userId]);
      await txn.delete('jwt_tokens', where: 'user_id = ?', whereArgs: [userId]);
      await txn.delete('sync_queue', where: 'user_id = ?', whereArgs: [userId]);
      await txn.delete('notifications', where: 'user_id = ?', whereArgs: [userId]);
      await txn.delete('user_activity_logs', where: 'user_id = ?', whereArgs: [userId]);
    });
    _logger.i('Cleared data for user: $userId');
  }

  /// Get database health information
  Future<Map<String, dynamic>> getDatabaseHealth() async {
    final health = <String, dynamic>{};
    
    try {
      final dbPath = await getDatabasePath();
      final file = File(dbPath);
      
      if (await file.exists()) {
        final sizeBytes = await file.length();
        health['size_mb'] = (sizeBytes / (1024 * 1024)).toStringAsFixed(2);
        health['size_bytes'] = sizeBytes;
        health['status'] = 'healthy';
      } else {
        health['size_mb'] = '0.00';
        health['size_bytes'] = 0;
        health['status'] = 'missing';
      }
      
      // Check database connectivity
      try {
        final db = await database;
        final result = await db.rawQuery('SELECT 1 as test');
        if (result.isNotEmpty && result.first['test'] == 1) {
          health['connectivity'] = 'ok';
        } else {
          health['connectivity'] = 'error';
          health['status'] = 'unhealthy';
        }
      } catch (e) {
        health['connectivity'] = 'failed';
        health['status'] = 'unhealthy';
        health['connectivity_error'] = e.toString();
      }
      
      // Get table counts for health check
      try {
        final stats = await getDatabaseStats();
        health['table_stats'] = stats;
      } catch (e) {
        health['stats_error'] = e.toString();
      }
      
    } catch (e) {
      health['status'] = 'error';
      health['error'] = e.toString();
      health['size_mb'] = '0.00';
      health['size_bytes'] = 0;
    }
    
    return health;
  }
}