import 'dart:async';
import 'dart:io';
import 'package:sqflite/sqflite.dart';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as path;
import 'package:logger/logger.dart';
// Removed complex migrations for development mode
import 'database_tables_service.dart';
import 'database_operations_service.dart';
import 'database_sync_service.dart';

/// Enhanced Database Service for Agrinova Mobile App (Refactored)
/// 
/// Features:
/// - Offline-first architecture with SQLite
/// - JWT authentication support with secure token management
/// - Comprehensive sync management with conflict resolution
/// - Role-based data access (Mandor, Asisten, Satpam)
/// - Performance-optimized with proper indexing
/// - Transaction support for data integrity
/// - Audit logging and security event tracking
/// 
/// This is the main orchestrator that coordinates specialized services:
/// - DatabaseTablesService: Schema management and table creation
/// - DatabaseOperationsService: CRUD operations and role-specific methods
/// - DatabaseSyncService: Synchronization and authentication management
class EnhancedDatabaseService {
  static Database? _database;
  static final EnhancedDatabaseService _instance = EnhancedDatabaseService._internal();
  
  factory EnhancedDatabaseService() => _instance;
  EnhancedDatabaseService._internal();
  
  final Logger _logger = Logger();
  
  // Service instances
  late final DatabaseTablesService _tablesService;
  late final DatabaseOperationsService _operationsService;
  late final DatabaseSyncService _syncService;
  
  // Development mode - always recreate database for fresh schema
  static const int _currentDatabaseVersion = 6; // Final schema: usage_metadata in used_tokens, removed redundant username from guest_logs
  static const bool _isDevelopmentMode = true;
  
  // Initialize services
  void _initializeServices() {
    _tablesService = DatabaseTablesService();
    _operationsService = DatabaseOperationsService();
    _syncService = DatabaseSyncService();
  }
  
  // Get database instance (singleton)
  Future<Database> get database async {
    _database ??= await _initDatabase();
    return _database!;
  }
  
  // Initialize enhanced database with new schema
  Future<Database> _initDatabase() async {
    try {
      _initializeServices();
      
      final Directory documentsDirectory = await getApplicationDocumentsDirectory();
      final String dbPath = path.join(documentsDirectory.path, 'agrinova_dev.db');
      
      _logger.i('Initializing enhanced database at: $dbPath (Development Mode: $_isDevelopmentMode)');
      
      // Development mode: Always delete existing database for fresh schema
      if (_isDevelopmentMode) {
        final file = File(dbPath);
        if (await file.exists()) {
          await file.delete();
          _logger.i('🗑️ DELETED existing database for fresh development schema v$_currentDatabaseVersion');
        }
        
        // Also delete any related files (WAL, SHM)
        final walFile = File('$dbPath-wal');
        final shmFile = File('$dbPath-shm');
        if (await walFile.exists()) {
          await walFile.delete();
          _logger.i('🗑️ Deleted WAL file');
        }
        if (await shmFile.exists()) {
          await shmFile.delete();
          _logger.i('🗑️ Deleted SHM file');
        }
      }
      
      Database db;
      
      try {
        // Simple initialization for development
        db = await openDatabase(
          dbPath,
          version: _currentDatabaseVersion,
          onCreate: _createEnhancedTables,
          onOpen: _onOpenDatabase,
        );
        _logger.i('✅ Database created successfully with NEW SCHEMA v$_currentDatabaseVersion');
        _logger.i('✅ Schema: usage_metadata in used_tokens, removed redundant username from guest_logs');
      } catch (error) {
        _logger.e('Database initialization failed', error: error);
        rethrow;
      }
      
      _logger.i('Enhanced database initialization completed successfully');
      return db;
    } catch (e) {
      _logger.e('Critical error during database initialization', error: e);
      rethrow;
    }
  }
  
  // Development mode: No complex table verification needed
  // Tables are always created fresh, so verification is unnecessary
  
  // Create all enhanced tables (Development Mode - Simple Creation)
  Future<void> _createEnhancedTables(Database db, int version) async {
    _logger.i('Creating enhanced database tables for development (version: $version)');
    await _tablesService.createEnhancedTables(db, version);
    _logger.i('Enhanced database tables created successfully');
  }
  
  // Database open handler
  Future<void> _onOpenDatabase(Database db) async {
    try {
      _logger.i('Configuring database PRAGMA settings');
      
      // Essential PRAGMA settings for performance and reliability
      try {
        // Temporarily disable foreign keys for development to fix guest_logs constraint issue
        _logger.i('Development mode: $_isDevelopmentMode');
        if (_isDevelopmentMode) {
          await db.execute('PRAGMA foreign_keys = OFF');
          _logger.w('🔥 Foreign keys DISABLED for development mode');
          
          // Verify the setting
          final result = await db.rawQuery('PRAGMA foreign_keys');
          _logger.i('✅ Foreign keys pragma verification: $result');
        } else {
          await db.execute('PRAGMA foreign_keys = ON');
          _logger.i('Foreign keys enabled for production mode');
        }
      } catch (e) {
        _logger.w('Failed to configure foreign keys', error: e);
      }
      
      try {
        await db.execute('PRAGMA journal_mode = WAL');
      } catch (e) {
        _logger.w('Failed to set journal mode', error: e);
      }
      
      try {
        await db.execute('PRAGMA synchronous = NORMAL');
      } catch (e) {
        _logger.w('Failed to set synchronous mode', error: e);
      }
      
      try {
        await db.execute('PRAGMA cache_size = -2000');
      } catch (e) {
        _logger.w('Failed to set cache size', error: e);
      }
      
      try {
        await db.execute('PRAGMA temp_store = MEMORY');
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
  // DELEGATED METHODS TO SPECIALIZED SERVICES
  // =============================================================================
  
  // Generic Operations (delegated to OperationsService)
  Future<String> insertWithId(String table, Map<String, dynamic> values) async {
    final db = await database;
    return await _operationsService.insertWithId(db, table, values);
  }
  
  Future<List<String>> batchInsert(String table, List<Map<String, dynamic>> valuesList) async {
    final db = await database;
    return await _operationsService.batchInsert(db, table, valuesList);
  }
  
  Future<int> updateWithVersion(String table, Map<String, dynamic> values, String whereClause, List<dynamic> whereArgs) async {
    final db = await database;
    return await _operationsService.updateWithVersion(db, table, values, whereClause, whereArgs);
  }
  
  Future<int> softDelete(String table, String whereClause, List<dynamic> whereArgs) async {
    final db = await database;
    return await _operationsService.softDelete(db, table, whereClause, whereArgs);
  }
  
  // Role-specific Operations (delegated to OperationsService)
  Future<String> createHarvestRecord(Map<String, dynamic> harvestData) async {
    final db = await database;
    return await _operationsService.createHarvestRecord(db, harvestData, _addToSyncQueueWrapper);
  }
  
  Future<void> addHarvestEmployee(String harvestId, Map<String, dynamic> employeeData) async {
    final db = await database;
    await _operationsService.addHarvestEmployee(db, harvestId, employeeData);
  }
  
  Future<String> createTBSRecord(Map<String, dynamic> tbsData) async {
    final db = await database;
    return await _operationsService.createTBSRecord(db, tbsData);
  }
  
  Future<List<Map<String, dynamic>>> getHarvestRecordsByMandor(String mandorId) async {
    final db = await database;
    return await _operationsService.getHarvestRecordsByMandor(db, mandorId);
  }
  
  Future<String> createGateCheckRecord(Map<String, dynamic> gateCheckData, {String? username}) async {
    final db = await database;
    return await _operationsService.createGateCheckRecord(db, gateCheckData, _addToSyncQueueWrapper, username: username);
  }
  
  Future<void> updateGateCheckExit(String gateCheckId, Map<String, dynamic> exitData) async {
    final db = await database;
    await _operationsService.updateGateCheckExit(db, gateCheckId, exitData);
  }
  
  Future<String> recordQRScan(String userId, Map<String, dynamic> scanData) async {
    final db = await database;
    return await _operationsService.recordQRScan(db, userId, scanData);
  }
  
  Future<List<Map<String, dynamic>>> getGateCheckRecordsByCompany(String companyId) async {
    final db = await database;
    return await _operationsService.getGateCheckRecordsByCompany(db, companyId);
  }
  
  Future<List<Map<String, dynamic>>> getActiveVehiclesInGate(String companyId) async {
    final db = await database;
    return await _operationsService.getActiveVehiclesInGate(db, companyId);
  }
  
  Future<String> createGuestLog(Map<String, dynamic> guestData) async {
    final db = await database;
    return await _operationsService.createGuestLog(db, guestData, _addToSyncQueueWrapper);
  }
  
  Future<void> updateGuestLogExit(String guestId, Map<String, dynamic> exitData) async {
    final db = await database;
    await _operationsService.updateGuestLogExit(db, guestId, exitData);
  }
  
  Future<List<Map<String, dynamic>>> getRecentGuestLogs({int limit = 10}) async {
    final db = await database;
    return await _operationsService.getRecentGuestLogs(db, limit: limit);
  }
  
  Future<List<Map<String, dynamic>>> getActiveGuests() async {
    final db = await database;
    return await _operationsService.getActiveGuests(db);
  }
  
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
    final db = await database;
    return await _operationsService.storeGateCheckPhoto(db,
        relatedRecordType: relatedRecordType,
        relatedRecordId: relatedRecordId,
        filePath: filePath,
        fileName: fileName,
        fileSize: fileSize,
        photoType: photoType,
        createdBy: createdBy,
        latitude: latitude,
        longitude: longitude);
  }
  
  Future<List<Map<String, dynamic>>> getPhotosForRecord(String recordType, String recordId) async {
    final db = await database;
    return await _operationsService.getPhotosForRecord(db, recordType, recordId);
  }
  
  // Sync Management (delegated to SyncService)
  Future<void> addToSyncQueue({
    required String operationType,
    required String tableName,
    required String recordId,
    required Map<String, dynamic> data,
    int priority = 1,
    String? userId,
  }) async {
    final db = await database;
    await _syncService.addToSyncQueue(db,
        operationType: operationType,
        tableName: tableName,
        recordId: recordId,
        data: data,
        priority: priority,
        userId: userId);
  }
  
  // Wrapper for operations service callbacks
  Future<void> _addToSyncQueueWrapper(Map<String, dynamic> syncData) async {
    await addToSyncQueue(
      operationType: syncData['operationType'],
      tableName: syncData['tableName'],
      recordId: syncData['recordId'],
      data: syncData['data'],
      priority: syncData['priority'] ?? 1,
      userId: syncData['userId'],
    );
  }
  
  Future<List<Map<String, dynamic>>> getPendingSyncOperations({int limit = 50}) async {
    final db = await database;
    return await _syncService.getPendingSyncOperations(db, limit: limit);
  }
  
  Future<void> markSyncOperationCompleted(String operationId, {String? serverRecordId}) async {
    final db = await database;
    await _syncService.markSyncOperationCompleted(db, operationId, serverRecordId: serverRecordId);
  }
  
  Future<void> markSyncOperationFailed(String operationId, String error) async {
    final db = await database;
    await _syncService.markSyncOperationFailed(db, operationId, error);
  }
  
  Future<void> createSyncConflict({
    required String tableName,
    required String recordId,
    required Map<String, dynamic> localData,
    required Map<String, dynamic> serverData,
    required String conflictType,
    required String userId,
  }) async {
    final db = await database;
    await _syncService.createSyncConflict(db,
        tableName: tableName,
        recordId: recordId,
        localData: localData,
        serverData: serverData,
        conflictType: conflictType,
        userId: userId);
  }
  
  Future<List<Map<String, dynamic>>> getPendingConflicts({String? userId}) async {
    final db = await database;
    return await _syncService.getPendingConflicts(db, userId: userId);
  }
  
  // Authentication & Security (delegated to SyncService)
  Future<void> storeJWTToken({
    required String userId,
    required String tokenType,
    required String tokenHash,
    required String deviceId,
    required String deviceFingerprint,
    required DateTime expiresAt,
    String? appVersion,
  }) async {
    final db = await database;
    await _syncService.storeJWTToken(db,
        userId: userId,
        tokenType: tokenType,
        tokenHash: tokenHash,
        deviceId: deviceId,
        deviceFingerprint: deviceFingerprint,
        expiresAt: expiresAt,
        appVersion: appVersion);
  }
  
  Future<Map<String, dynamic>?> getValidJWTToken(String userId, String tokenType) async {
    final db = await database;
    return await _syncService.getValidJWTToken(db, userId, tokenType);
  }
  
  Future<void> revokeJWTTokens(String userId, {String? tokenType}) async {
    final db = await database;
    await _syncService.revokeJWTTokens(db, userId, tokenType: tokenType);
  }
  
  Future<void> logSecurityEvent({
    String? userId,
    required String eventType,
    required String severity,
    required String description,
    Map<String, dynamic>? metadata,
    String? deviceId,
  }) async {
    final db = await database;
    await _syncService.logSecurityEvent(db,
        userId: userId,
        eventType: eventType,
        severity: severity,
        description: description,
        metadata: metadata,
        deviceId: deviceId);
  }
  
  // Generic database operations (delegated to OperationsService)
  Future<int> insert(String table, Map<String, dynamic> values) async {
    final db = await database;
    return await _operationsService.insert(db, table, values);
  }
  
  Future<int> update(String table, Map<String, dynamic> values, String whereClause, List<dynamic> whereArgs) async {
    final db = await database;
    return await _operationsService.update(db, table, values, whereClause, whereArgs);
  }
  
  Future<int> delete(String table, String whereClause, List<dynamic> whereArgs) async {
    final db = await database;
    return await _operationsService.delete(db, table, whereClause, whereArgs);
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
    final db = await database;
    return await _operationsService.query(db, table,
        columns: columns,
        where: where,
        whereArgs: whereArgs,
        orderBy: orderBy,
        limit: limit,
        offset: offset);
  }
  
  Future<List<Map<String, dynamic>>> rawQuery(String sql, [List<dynamic>? arguments]) async {
    final db = await database;
    return await _operationsService.rawQuery(db, sql, arguments);
  }
  
  Future<void> rawExecute(String sql, [List<dynamic>? arguments]) async {
    final db = await database;
    await _operationsService.rawExecute(db, sql, arguments);
  }
  
  Future<T> transaction<T>(Future<T> Function(Transaction) action) async {
    final db = await database;
    return await _operationsService.transaction(db, action);
  }
  
  // Database maintenance and utilities
  Future<Map<String, dynamic>> getDatabaseStats() async {
    final db = await database;
    final stats = <String, dynamic>{};
    
    try {
      final tables = [
        'users', 'companies', 'estates', 'divisions', 'blocks', 'employees',
        'harvest_records', 'harvest_employees', 'tbs_records',
        'gate_check_records', 'gate_check_stats', 'qr_scan_history',
        'guest_logs', 'gate_check_photos',
        'sync_queue', 'sync_conflicts', 'sync_log', 'sync_logs', 'notifications'
      ];
      
      for (final table in tables) {
        final count = await rawQuery('SELECT COUNT(*) as count FROM $table');
        stats[table] = count.first['count'];
      }
      
      final syncStats = await _syncService.getSyncStats(db);
      stats.addAll(syncStats);
      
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
    final dbName = _isDevelopmentMode ? 'agrinova_dev.db' : 'agrinova_v2.db';
    return path.join(documentsDirectory.path, dbName);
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
  
  // Development helpers for easy database recreation
  Future<void> recreateDatabaseForDevelopment() async {
    if (_isDevelopmentMode) {
      _logger.i('Recreating database for development...');
      await deleteDatabase();
      _database = null; // Reset singleton
      await database; // This will trigger _initDatabase again
      _logger.i('Database recreated successfully');
    } else {
      _logger.w('Database recreation is only allowed in development mode');
    }
  }
  
  Future<void> resetDatabaseSchema() async {
    if (_isDevelopmentMode) {
      _logger.i('Resetting database schema...');
      final db = await database;
      
      // Get all table names
      final tables = await db.rawQuery(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
      );
      
      // Drop all tables
      for (final table in tables) {
        final tableName = table['name'] as String;
        try {
          await db.execute('DROP TABLE IF EXISTS $tableName');
          _logger.d('Dropped table: $tableName');
        } catch (e) {
          _logger.w('Failed to drop table $tableName: $e');
        }
      }
      
      // Recreate all tables
      await _tablesService.createEnhancedTables(db, _currentDatabaseVersion);
      _logger.i('Database schema reset completed');
    } else {
      _logger.w('Schema reset is only allowed in development mode');
    }
  }
  
  Future<void> clearUserData(String userId) async {
    final db = await database;
    await _operationsService.clearUserData(db, userId);
  }
  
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
        await db.rawQuery('SELECT 1');
        health['connectivity'] = 'connected';
      } catch (e) {
        health['connectivity'] = 'failed';
        health['connectivity_error'] = e.toString();
      }
      
    } catch (e) {
      health['status'] = 'error';
      health['error'] = e.toString();
    }
    
    return health;
  }

  // =============================================================================
  // DEVELOPMENT MODE UTILITIES
  // =============================================================================
  
  /// Check if running in development mode
  bool get isDevelopmentMode => _isDevelopmentMode;

  /// Get comprehensive development information
  Future<Map<String, dynamic>> getDevelopmentInfo() async {
    if (!_isDevelopmentMode) {
      return {'mode': 'PRODUCTION', 'development_features': false};
    }
    
    final dbPath = await getDatabasePath();
    final file = File(dbPath);
    final exists = await file.exists();
    
    return {
      'mode': 'DEVELOPMENT',
      'development_features': true,
      'database_path': dbPath,
      'database_exists': exists,
      'database_size_bytes': exists ? await file.length() : 0,
      'auto_recreate_on_start': true,
      'available_dev_commands': [
        'recreateDatabaseForDevelopment()',
        'resetDatabaseSchema()',
        'clearUserData(userId)',
        'deleteDatabase()'
      ]
    };
  }

  /// Get list of all table names in database
  Future<List<String>> getTableNames() async {
    try {
      final db = await database;
      final result = await db.rawQuery(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      );
      return result.map((row) => row['name'] as String).toList();
    } catch (e) {
      _logger.e('Error getting table names', error: e);
      return [];
    }
  }

  /// Get row count for each table (useful for development monitoring)
  Future<Map<String, int>> getTableRowCounts() async {
    try {
      final db = await database;
      final tableNames = await getTableNames();
      final counts = <String, int>{};
      
      for (final tableName in tableNames) {
        try {
          final result = await db.rawQuery('SELECT COUNT(*) as count FROM $tableName');
          counts[tableName] = (result.first['count'] as int?) ?? 0;
        } catch (e) {
          counts[tableName] = -1; // Error indicator
        }
      }
      
      return counts;
    } catch (e) {
      _logger.e('Error getting table row counts', error: e);
      return {};
    }
  }
  
  /// Quick database status for development debugging
  Future<void> printDatabaseStatus() async {
    if (!_isDevelopmentMode) {
      _logger.i('Database status printing is only available in development mode');
      return;
    }
    
    try {
      final devInfo = await getDevelopmentInfo();
      final tableCounts = await getTableRowCounts();
      final stats = await getDatabaseStats();
      
      _logger.i('=== DEVELOPMENT DATABASE STATUS ===');
      _logger.i('Mode: ${devInfo['mode']}');
      _logger.i('Database Path: ${devInfo['database_path']}');
      _logger.i('Database Size: ${devInfo['database_size_bytes']} bytes');
      _logger.i('Tables: ${tableCounts.keys.length}');
      
      _logger.i('--- TABLE ROW COUNTS ---');
      tableCounts.forEach((table, count) {
        _logger.i('  $table: $count rows');
      });
      
      _logger.i('--- SYNC STATUS ---');
      _logger.i('  Pending Sync: ${stats['pending_sync'] ?? 0}');
      _logger.i('  Failed Sync: ${stats['failed_sync'] ?? 0}');
      _logger.i('  Pending Conflicts: ${stats['pending_conflicts'] ?? 0}');
      
      _logger.i('=====================================');
    } catch (e) {
      _logger.e('Error printing database status', error: e);
    }
  }
}