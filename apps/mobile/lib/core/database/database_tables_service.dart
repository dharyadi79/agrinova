import 'package:sqflite/sqflite.dart';
import 'package:logger/logger.dart';

/// Database Tables Service for Agrinova Mobile App
/// 
/// Handles all table creation and schema management for the SQLite database.
/// This includes authentication, master data, user assignments, harvest, 
/// gate check, sync, and system tables.
class DatabaseTablesService {
  final Logger _logger = Logger();

  // Create all enhanced tables
  Future<void> createEnhancedTables(Database db, int version) async {
    _logger.i('Creating enhanced database tables version: $version');
    
    await db.transaction((txn) async {
      // Execute the complete schema from the SQL file
      await createAuthenticationTables(txn);
      await createMasterDataTables(txn);
      await createUserAssignmentTables(txn);
      await createHarvestTables(txn);
      await createGateCheckTables(txn);
      await createSyncTables(txn);
      await createSystemTables(txn);
      await createIndexes(txn);
      await createViews(txn);
    });
    
    _logger.i('Enhanced database tables created successfully');
  }

  // Authentication & Security Tables
  Future<void> createAuthenticationTables(Transaction txn) async {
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
        usage_metadata TEXT, -- JSON metadata for phase tracking and additional context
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
  Future<void> createMasterDataTables(Transaction txn) async {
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
  Future<void> createUserAssignmentTables(Transaction txn) async {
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
  Future<void> createHarvestTables(Transaction txn) async {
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
  Future<void> createGateCheckTables(Transaction txn) async {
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
        sync_status TEXT DEFAULT 'PENDING' CHECK (sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED', 'CONFLICT'))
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
  Future<void> createSyncTables(Transaction txn) async {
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
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        scheduled_at INTEGER,
        started_at INTEGER,
        completed_at INTEGER,
        user_id TEXT,
        device_id TEXT,
        status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED')),
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Sync Conflicts
    await txn.execute('''
      CREATE TABLE sync_conflicts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conflict_id TEXT UNIQUE NOT NULL,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        operation_type TEXT NOT NULL,
        local_data TEXT NOT NULL,
        server_data TEXT NOT NULL,
        conflict_type TEXT NOT NULL CHECK (conflict_type IN ('UPDATE_CONFLICT', 'DELETE_CONFLICT', 'INSERT_CONFLICT')),
        resolution_strategy TEXT CHECK (resolution_strategy IN ('SERVER_WINS', 'CLIENT_WINS', 'MERGE', 'MANUAL')),
        resolved INTEGER DEFAULT 0,
        resolved_at INTEGER,
        resolved_by TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        user_id TEXT,
        device_id TEXT,
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Sync Log (Session-based sync tracking)
    await txn.execute('''
      CREATE TABLE sync_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sync_session_id TEXT NOT NULL,
        table_name TEXT NOT NULL,
        operation_type TEXT NOT NULL,
        records_processed INTEGER DEFAULT 0,
        records_succeeded INTEGER DEFAULT 0,
        records_failed INTEGER DEFAULT 0,
        started_at INTEGER NOT NULL,
        completed_at INTEGER,
        duration_ms INTEGER,
        error_details TEXT,
        user_id TEXT,
        device_id TEXT,
        status TEXT DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED')),
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
    
    // Sync Logs (Role-based Individual operation audit trail) 
    await txn.execute('''
      CREATE TABLE sync_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        log_id TEXT UNIQUE NOT NULL,
        device_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_role TEXT NOT NULL CHECK (user_role IN ('mandor', 'asisten', 'satpam', 'manager', 'area_manager', 'company_admin', 'super_admin')),
        company_id TEXT NOT NULL,
        operation_type TEXT NOT NULL CHECK (operation_type IN ('FULL_SYNC', 'INCREMENTAL_SYNC', 'PUSH_SYNC', 'PULL_SYNC', 'ROLE_SPECIFIC_SYNC')),
        sync_context TEXT CHECK (sync_context IN ('HARVEST_DATA', 'GATE_CHECK_DATA', 'APPROVAL_DATA', 'MASTER_DATA', 'USER_DATA', 'MIXED')),
        table_name TEXT,
        record_count INTEGER DEFAULT 0,
        records_processed INTEGER DEFAULT 0,
        records_successful INTEGER DEFAULT 0,
        records_failed INTEGER DEFAULT 0,
        conflicts_detected INTEGER DEFAULT 0,
        conflicts_resolved INTEGER DEFAULT 0,
        sync_priority INTEGER DEFAULT 1 CHECK (sync_priority IN (1, 2, 3, 4, 5)),
        sync_started_at INTEGER NOT NULL,
        sync_completed_at INTEGER,
        duration_ms INTEGER,
        status TEXT NOT NULL CHECK (status IN ('STARTED', 'COMPLETED', 'FAILED', 'CANCELLED')),
        error_message TEXT,
        error_details TEXT,
        network_type TEXT,
        battery_level INTEGER,
        data_usage_kb INTEGER,
        role_specific_metrics TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
        FOREIGN KEY (company_id) REFERENCES companies (company_id) ON DELETE CASCADE
      )
    ''');
    
    // Triggers for automatic timestamp updates
    await txn.execute('''
      CREATE TRIGGER sync_queue_update_timestamp 
      AFTER UPDATE ON sync_queue 
      BEGIN
        UPDATE sync_queue SET updated_at = (strftime('%s', 'now') * 1000) WHERE id = NEW.id;
      END;
    ''');
    
    await txn.execute('''
      CREATE TRIGGER sync_conflicts_update_timestamp 
      AFTER UPDATE ON sync_conflicts 
      BEGIN
        UPDATE sync_conflicts SET updated_at = (strftime('%s', 'now') * 1000) WHERE id = NEW.id;
      END;
    ''');
  }

  // System Tables
  Future<void> createSystemTables(Transaction txn) async {
    // Notifications
    await txn.execute('''
      CREATE TABLE notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        notification_id TEXT UNIQUE NOT NULL,
        user_id TEXT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('INFO', 'WARNING', 'ERROR', 'SUCCESS', 'APPROVAL', 'SYNC')),
        category TEXT DEFAULT 'GENERAL' CHECK (category IN ('GENERAL', 'HARVEST', 'GATE_CHECK', 'SYNC', 'SECURITY', 'SYSTEM')),
        priority INTEGER DEFAULT 1 CHECK (priority IN (1, 2, 3, 4, 5)),
        is_read INTEGER DEFAULT 0,
        is_persistent INTEGER DEFAULT 0,
        action_required INTEGER DEFAULT 0,
        action_type TEXT,
        action_data TEXT,
        scheduled_at INTEGER,
        delivered_at INTEGER,
        read_at INTEGER,
        expires_at INTEGER,
        related_record_type TEXT,
        related_record_id TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
      )
    ''');
    
    // System Settings
    await txn.execute('''
      CREATE TABLE system_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        setting_key TEXT UNIQUE NOT NULL,
        setting_value TEXT,
        setting_type TEXT DEFAULT 'STRING' CHECK (setting_type IN ('STRING', 'INTEGER', 'BOOLEAN', 'JSON')),
        description TEXT,
        is_user_configurable INTEGER DEFAULT 0,
        requires_restart INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    ''');
    
    // Audit Trail
    await txn.execute('''
      CREATE TABLE audit_trail (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        audit_id TEXT UNIQUE NOT NULL,
        user_id TEXT,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        operation_type TEXT NOT NULL CHECK (operation_type IN ('CREATE', 'UPDATE', 'DELETE', 'SELECT')),
        old_values TEXT,
        new_values TEXT,
        changed_fields TEXT,
        ip_address TEXT,
        user_agent TEXT,
        platform TEXT,
        device_id TEXT,
        occurred_at INTEGER NOT NULL,
        synced_at INTEGER,
        sync_status TEXT DEFAULT 'PENDING',
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE SET NULL
      )
    ''');
  }

  // Create performance indexes
  Future<void> createIndexes(Transaction txn) async {
    // User indexes
    await txn.execute('CREATE INDEX idx_users_user_id ON users (user_id)');
    await txn.execute('CREATE INDEX idx_users_username ON users (username)');
    await txn.execute('CREATE INDEX idx_users_company_id ON users (company_id)');
    await txn.execute('CREATE INDEX idx_users_role ON users (role)');
    await txn.execute('CREATE INDEX idx_users_sync_status ON users (sync_status)');
    
    // JWT Token indexes
    await txn.execute('CREATE INDEX idx_jwt_tokens_user_id ON jwt_tokens (user_id)');
    await txn.execute('CREATE INDEX idx_jwt_tokens_device_id ON jwt_tokens (device_id)');
    await txn.execute('CREATE INDEX idx_jwt_tokens_expires_at ON jwt_tokens (expires_at)');
    await txn.execute('CREATE INDEX idx_jwt_tokens_is_active ON jwt_tokens (is_active)');
    
    // Harvest indexes
    await txn.execute('CREATE INDEX idx_harvest_records_harvest_id ON harvest_records (harvest_id)');
    await txn.execute('CREATE INDEX idx_harvest_records_mandor_id ON harvest_records (mandor_id)');
    await txn.execute('CREATE INDEX idx_harvest_records_status ON harvest_records (status)');
    await txn.execute('CREATE INDEX idx_harvest_records_sync_status ON harvest_records (sync_status)');
    await txn.execute('CREATE INDEX idx_harvest_records_harvest_date ON harvest_records (harvest_date)');
    
    // Gate Check indexes
    await txn.execute('CREATE INDEX idx_gate_check_records_gate_check_id ON gate_check_records (gate_check_id)');
    await txn.execute('CREATE INDEX idx_gate_check_records_vehicle_plate ON gate_check_records (vehicle_plate)');
    await txn.execute('CREATE INDEX idx_gate_check_records_status ON gate_check_records (status)');
    await txn.execute('CREATE INDEX idx_gate_check_records_entry_time ON gate_check_records (entry_time)');
    await txn.execute('CREATE INDEX idx_gate_check_records_sync_status ON gate_check_records (sync_status)');
    
    // Guest Log indexes
    await txn.execute('CREATE INDEX idx_guest_logs_guest_id ON guest_logs (guest_id)');
    await txn.execute('CREATE INDEX idx_guest_logs_status ON guest_logs (status)');
    await txn.execute('CREATE INDEX idx_guest_logs_generation_intent ON guest_logs (generation_intent)');
    await txn.execute('CREATE INDEX idx_guest_logs_sync_status ON guest_logs (sync_status)');
    
    // Sync indexes
    await txn.execute('CREATE INDEX idx_sync_queue_status ON sync_queue (status)');
    await txn.execute('CREATE INDEX idx_sync_queue_priority ON sync_queue (priority)');
    await txn.execute('CREATE INDEX idx_sync_queue_user_id ON sync_queue (user_id)');
    await txn.execute('CREATE INDEX idx_sync_queue_table_name ON sync_queue (table_name)');
    
    // Sync Logs indexes (Role-Based Performance Optimization)
    await txn.execute('CREATE INDEX idx_sync_logs_device_id ON sync_logs (device_id)');
    await txn.execute('CREATE INDEX idx_sync_logs_user_id ON sync_logs (user_id)');
    await txn.execute('CREATE INDEX idx_sync_logs_operation_type ON sync_logs (operation_type)');
    await txn.execute('CREATE INDEX idx_sync_logs_status ON sync_logs (status)');
    await txn.execute('CREATE INDEX idx_sync_logs_sync_started_at ON sync_logs (sync_started_at)');
    await txn.execute('CREATE INDEX idx_sync_logs_sync_completed_at ON sync_logs (sync_completed_at)');
    
    // Role-Specific Sync Indexes
    await txn.execute('CREATE INDEX idx_sync_logs_user_role ON sync_logs (user_role)');
    await txn.execute('CREATE INDEX idx_sync_logs_company_id ON sync_logs (company_id)');
    await txn.execute('CREATE INDEX idx_sync_logs_sync_context ON sync_logs (sync_context)');
    await txn.execute('CREATE INDEX idx_sync_logs_sync_priority ON sync_logs (sync_priority)');
    
    // Composite Indexes for Role-Based Queries
    await txn.execute('CREATE INDEX idx_sync_logs_role_status ON sync_logs (user_role, status)');
    await txn.execute('CREATE INDEX idx_sync_logs_role_context ON sync_logs (user_role, sync_context)');
    await txn.execute('CREATE INDEX idx_sync_logs_mandor_harvest ON sync_logs (user_role, sync_context) WHERE user_role = "mandor" AND sync_context = "HARVEST_DATA"');
    await txn.execute('CREATE INDEX idx_sync_logs_satpam_gate ON sync_logs (user_role, sync_context) WHERE user_role = "satpam" AND sync_context = "GATE_CHECK_DATA"');
    
    // Notification indexes
    await txn.execute('CREATE INDEX idx_notifications_user_id ON notifications (user_id)');
    await txn.execute('CREATE INDEX idx_notifications_is_read ON notifications (is_read)');
    await txn.execute('CREATE INDEX idx_notifications_type ON notifications (type)');
    await txn.execute('CREATE INDEX idx_notifications_created_at ON notifications (created_at)');
  }

  // Create views for complex queries
  Future<void> createViews(Transaction txn) async {
    // User Permissions View
    await txn.execute('''
      CREATE VIEW user_permissions AS
      SELECT 
        u.user_id,
        u.username,
        u.role,
        u.company_id,
        GROUP_CONCAT(DISTINCT ue.estate_id) as estate_ids,
        GROUP_CONCAT(DISTINCT ud.division_id) as division_ids
      FROM users u
      LEFT JOIN user_estates ue ON u.user_id = ue.user_id AND ue.is_active = 1
      LEFT JOIN user_divisions ud ON u.user_id = ud.user_id AND ud.is_active = 1
      WHERE u.is_active = 1
      GROUP BY u.user_id, u.username, u.role, u.company_id
    ''');
    
    // Harvest Summary View
    await txn.execute('''
      CREATE VIEW harvest_summary AS
      SELECT 
        hr.harvest_id,
        hr.harvest_date,
        hr.status,
        hr.mandor_id,
        u.full_name as mandor_name,
        b.name as block_name,
        d.name as division_name,
        e.name as estate_name,
        hr.total_employees,
        hr.total_tbs,
        hr.total_weight,
        hr.total_brondolan
      FROM harvest_records hr
      JOIN users u ON hr.mandor_id = u.user_id
      JOIN blocks b ON hr.block_id = b.block_id
      JOIN divisions d ON b.division_id = d.division_id
      JOIN estates e ON d.estate_id = e.estate_id
    ''');
    
    // Gate Check Dashboard View
    await txn.execute('''
      CREATE VIEW gate_check_dashboard AS
      SELECT 
        gcr.gate_check_id,
        gcr.vehicle_plate,
        gcr.driver_name,
        gcr.status,
        gcr.entry_time,
        gcr.exit_time,
        c.name as company_name,
        u.full_name as created_by_name,
        CASE 
          WHEN gcr.exit_time IS NULL THEN 'INSIDE'
          ELSE 'COMPLETED'
        END as current_status
      FROM gate_check_records gcr
      JOIN companies c ON gcr.company_id = c.company_id
      JOIN users u ON gcr.created_by = u.user_id
      ORDER BY gcr.entry_time DESC
    ''');
    
    // Role-Specific Sync Status View
    await txn.execute('''
      CREATE VIEW role_sync_status AS
      SELECT 
        sl.user_role,
        sl.company_id,
        sl.sync_context,
        COUNT(*) as total_syncs,
        COUNT(CASE WHEN sl.status = 'COMPLETED' THEN 1 END) as successful_syncs,
        COUNT(CASE WHEN sl.status = 'FAILED' THEN 1 END) as failed_syncs,
        COUNT(CASE WHEN sl.status = 'STARTED' THEN 1 END) as ongoing_syncs,
        AVG(sl.duration_ms) as avg_duration_ms,
        SUM(sl.records_processed) as total_records_processed,
        SUM(sl.records_successful) as total_records_successful,
        SUM(sl.conflicts_detected) as total_conflicts_detected,
        MAX(sl.sync_completed_at) as last_successful_sync,
        c.name as company_name
      FROM sync_logs sl
      JOIN companies c ON sl.company_id = c.company_id
      WHERE sl.sync_completed_at IS NOT NULL
      GROUP BY sl.user_role, sl.company_id, sl.sync_context, c.name
    ''');
    
    // Mandor Harvest Sync View
    await txn.execute('''
      CREATE VIEW mandor_harvest_sync AS
      SELECT 
        sl.user_id,
        u.full_name as mandor_name,
        sl.company_id,
        c.name as company_name,
        COUNT(*) as harvest_sync_count,
        SUM(sl.records_processed) as total_harvest_records,
        SUM(sl.records_successful) as successful_harvest_records,
        AVG(sl.duration_ms) as avg_sync_duration,
        MAX(sl.sync_completed_at) as last_harvest_sync,
        COUNT(CASE WHEN sl.status = 'FAILED' THEN 1 END) as failed_harvest_syncs
      FROM sync_logs sl
      JOIN users u ON sl.user_id = u.user_id
      JOIN companies c ON sl.company_id = c.company_id
      WHERE sl.user_role = 'mandor' AND sl.sync_context = 'HARVEST_DATA'
      GROUP BY sl.user_id, u.full_name, sl.company_id, c.name
    ''');
    
    // Satpam Gate Check Sync View
    await txn.execute('''
      CREATE VIEW satpam_gate_sync AS
      SELECT 
        sl.user_id,
        u.full_name as satpam_name,
        sl.company_id,
        c.name as company_name,
        COUNT(*) as gate_sync_count,
        SUM(sl.records_processed) as total_gate_records,
        SUM(sl.records_successful) as successful_gate_records,
        AVG(sl.duration_ms) as avg_sync_duration,
        MAX(sl.sync_completed_at) as last_gate_sync,
        COUNT(CASE WHEN sl.status = 'FAILED' THEN 1 END) as failed_gate_syncs
      FROM sync_logs sl
      JOIN users u ON sl.user_id = u.user_id
      JOIN companies c ON sl.company_id = c.company_id
      WHERE sl.user_role = 'satpam' AND sl.sync_context = 'GATE_CHECK_DATA'
      GROUP BY sl.user_id, u.full_name, sl.company_id, c.name
    ''');
  }
}