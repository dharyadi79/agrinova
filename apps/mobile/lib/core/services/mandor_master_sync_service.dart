import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:logger/logger.dart';
import '../graphql/graphql_client.dart';
import '../graphql/mandor_master_sync_queries.dart';
import '../database/enhanced_database_service.dart';
import 'device_service.dart';
import 'jwt_storage_service.dart';

/// Service for Mandor master data sync (one-way: server → local)
/// Handles syncing employees and blocks from server to local SQLite
class MandorMasterSyncService {
  final AgroGraphQLClient _graphqlClient;
  final EnhancedDatabaseService _databaseService;
  final JWTStorageService _jwtStorageService;
  final Logger _logger = Logger();

  MandorMasterSyncService({
    required AgroGraphQLClient graphqlClient,
    required EnhancedDatabaseService databaseService,
    required JWTStorageService jwtStorageService,
  })  : _graphqlClient = graphqlClient,
        _databaseService = databaseService,
        _jwtStorageService = jwtStorageService;

  /// Sync all master data (employees and blocks)
  Future<MasterSyncResult> syncAll() async {
    _logger.i('Starting Mandor master data sync...');

    final result = MasterSyncResult();

    try {
      // Sync employees
      final employeeResult = await syncEmployees();
      result.employeesSynced = employeeResult.count;
      result.employeesSuccess = employeeResult.success;

      // Sync blocks
      final blockResult = await syncBlocks();
      result.blocksSynced = blockResult.count;
      result.blocksSuccess = blockResult.success;

      result.success = employeeResult.success && blockResult.success;
      result.message = result.success 
        ? 'Sync completed: ${result.employeesSynced} employees, ${result.blocksSynced} blocks'
        : 'Sync partially failed';

      _logger.i('Master data sync completed: ${result.message}');
    } catch (e) {
      _logger.e('Master data sync failed: $e');
      result.success = false;
      result.message = 'Sync failed: $e';
    }

    return result;
  }

  /// Sync employees from server to local SQLite
  Future<SyncItemResult> syncEmployees({String? divisionId, String? search}) async {
    _logger.i('Syncing employees from server...');

    try {
      final QueryOptions options = QueryOptions(
        document: gql(MandorMasterSyncQueries.getEmployees),
        variables: {
          if (divisionId != null) 'divisionId': divisionId,
          if (search != null) 'search': search,
        },
        fetchPolicy: FetchPolicy.networkOnly,
      );

      final result = await _graphqlClient.query(options);

      if (result.hasException) {
        _logger.e('GraphQL Error syncing employees: ${result.exception}');
        return SyncItemResult(success: false, count: 0, error: result.exception.toString());
      }

      final employees = result.data?['mandorEmployees'] as List<dynamic>? ?? [];
      _logger.i('Received ${employees.length} employees from server');

      int syncedCount = 0;
      for (var emp in employees) {
        try {
          await _upsertEmployee(emp);
          syncedCount++;
        } catch (e) {
          _logger.w('Failed to upsert employee ${emp['id']}: $e');
        }
      }

      _logger.i('Synced $syncedCount employees to local database');
      return SyncItemResult(success: true, count: syncedCount);
    } catch (e) {
      _logger.e('Error syncing employees: $e');
      return SyncItemResult(success: false, count: 0, error: e.toString());
    }
  }

  /// Sync blocks from server to local SQLite
  Future<SyncItemResult> syncBlocks({String? divisionId}) async {
    _logger.i('Syncing blocks from server...');

    try {
      final QueryOptions options = QueryOptions(
        document: gql(MandorMasterSyncQueries.getBlocks),
        variables: {
          if (divisionId != null) 'divisionId': divisionId,
        },
        fetchPolicy: FetchPolicy.networkOnly,
      );

      final result = await _graphqlClient.query(options);

      if (result.hasException) {
        _logger.e('GraphQL Error syncing blocks: ${result.exception}');
        return SyncItemResult(success: false, count: 0, error: result.exception.toString());
      }

      final blocks = result.data?['mandorBlocks'] as List<dynamic>? ?? [];
      _logger.i('Received ${blocks.length} blocks from server');

      int syncedCount = 0;
      for (var block in blocks) {
        try {
          await _upsertBlock(block);
          syncedCount++;
        } catch (e) {
          _logger.w('Failed to upsert block ${block['id']}: $e');
        }
      }

      _logger.i('Synced $syncedCount blocks to local database');
      return SyncItemResult(success: true, count: syncedCount);
    } catch (e) {
      _logger.e('Error syncing blocks: $e');
      return SyncItemResult(success: false, count: 0, error: e.toString());
    }
  }

  /// Pull harvest updates from server (approved/rejected status)
  Future<SyncItemResult> pullHarvestUpdates() async {
    _logger.i('Pulling harvest updates from server...');

    try {
      // Get last sync timestamp
      final lastSyncAt = await _getLastHarvestSyncTimestamp();
      final deviceId = await _getDeviceId();

      final QueryOptions options = QueryOptions(
        document: gql(MandorMasterSyncQueries.getServerUpdates),
        variables: {
          'since': lastSyncAt.toIso8601String(),
          'deviceId': deviceId,
        },
        fetchPolicy: FetchPolicy.networkOnly,
      );

      final result = await _graphqlClient.query(options);

      if (result.hasException) {
        _logger.e('GraphQL Error pulling harvest updates: ${result.exception}');
        return SyncItemResult(success: false, count: 0, error: result.exception.toString());
      }

      final updates = result.data?['mandorServerUpdates'] as List<dynamic>? ?? [];
      _logger.i('Received ${updates.length} harvest updates from server');

      int updatedCount = 0;
      for (var update in updates) {
        try {
          await _updateLocalHarvestStatus(update);
          updatedCount++;
        } catch (e) {
          _logger.w('Failed to update harvest ${update['id']}: $e');
        }
      }

      // Save last sync timestamp
      await _saveLastHarvestSyncTimestamp(DateTime.now());

      _logger.i('Updated $updatedCount harvest records from server');
      return SyncItemResult(success: true, count: updatedCount);
    } catch (e) {
      _logger.e('Error pulling harvest updates: $e');
      return SyncItemResult(success: false, count: 0, error: e.toString());
    }
  }

  // Private helper methods

  Future<void> _upsertEmployee(Map<String, dynamic> emp) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    
    // Check if employee exists using employee_id (UUID)
    final existing = await _databaseService.query(
      'employees',
      where: 'employee_id = ?',
      whereArgs: [emp['id']],
    );

    final employeeData = {
      'employee_id': emp['id'], // UUID from server
      'company_id': emp['companyId'] ?? '',
      'employee_code': emp['nik'] ?? '', // Added employee_code
      'full_name': emp['name'] ?? '',
      'position': emp['role'] ?? '',
      'is_active': (emp['isActive'] == true) ? 1 : 0,
      'updated_at': now,
      'sync_status': 'SYNCED',
      'synced_at': now,
    };

    if (existing.isEmpty) {
      employeeData['created_at'] = now;
      await _databaseService.insert('employees', employeeData);
    } else {
      await _databaseService.update(
        'employees',
        employeeData,
        where: 'employee_id = ?',
        whereArgs: [emp['id']],
      );
    }
  }

  Future<void> _upsertBlock(Map<String, dynamic> block) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    
    final existing = await _databaseService.query(
      'blocks',
      where: 'block_id = ?',
      whereArgs: [block['id']],
    );

    final blockData = {
      'block_id': block['id'], // UUID from server
      'division_id': block['divisionId'] ?? '',
      'code': block['blockCode'] ?? '',
      'name': block['name'] ?? '',
      'area_hectares': (block['luasHa'] as num?)?.toDouble(), // Mapped to area_hectares
      'planting_year': block['plantingYear'],
      'variety_type': block['cropType'],
      'is_active': 1,
      'updated_at': now,
      'sync_status': 'SYNCED',
      'synced_at': now,
    };

    if (existing.isEmpty) {
      blockData['created_at'] = now;
      await _databaseService.insert('blocks', blockData);
    } else {
      await _databaseService.update(
        'blocks',
        blockData,
        where: 'block_id = ?',
        whereArgs: [block['id']],
      );
    }
  }

  Future<void> _updateLocalHarvestStatus(Map<String, dynamic> update) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    
    // Try to find by server ID first, then by local ID
    final serverId = update['id'];
    final localId = update['localId'];

    String? whereClause;
    List<dynamic>? whereArgs;

    if (localId != null) {
      whereClause = 'id = ? OR id = ?';
      whereArgs = [localId, serverId];
    } else {
      whereClause = 'id = ?';
      whereArgs = [serverId];
    }

    final harvestData = {
      'status': update['status'],
      'approved_by_id': update['approvedBy'],
      'approval_date': update['approvedAt'] != null 
        ? DateTime.parse(update['approvedAt']).millisecondsSinceEpoch 
        : null,
      'rejection_reason': update['rejectedReason'],
      'sync_status': 'SYNCED',
      'synced_at': now,
      'updated_at': now,
    };

    await _databaseService.update(
      'harvest_records',
      harvestData,
      where: whereClause,
      whereArgs: whereArgs,
    );
  }

  Future<DateTime> _getLastHarvestSyncTimestamp() async {
    try {
      final settings = await _databaseService.query(
        'app_settings',
        where: 'key = ?',
        whereArgs: ['last_harvest_sync_at'],
      );

      if (settings.isNotEmpty) {
        final value = settings.first['value'] as String?;
        if (value != null) {
          return DateTime.parse(value);
        }
      }
    } catch (e) {
      _logger.d('No last sync timestamp found, using default');
    }
    
    // Default: 30 days ago
    return DateTime.now().subtract(const Duration(days: 30));
  }

  Future<void> _saveLastHarvestSyncTimestamp(DateTime timestamp) async {
    final now = DateTime.now().millisecondsSinceEpoch;

    try {
      final existing = await _databaseService.query(
        'app_settings',
        where: 'key = ?',
        whereArgs: ['last_harvest_sync_at'],
      );

      if (existing.isEmpty) {
        await _databaseService.insert('app_settings', {
          'key': 'last_harvest_sync_at',
          'value': timestamp.toIso8601String(),
          'type': 'STRING',
          'description': 'Last harvest sync timestamp',
          'created_at': now,
          'updated_at': now,
        });
      } else {
        await _databaseService.update(
          'app_settings',
          {
            'value': timestamp.toIso8601String(),
            'updated_at': now,
          },
          where: 'key = ?',
          whereArgs: ['last_harvest_sync_at'],
        );
      }
    } catch (e) {
      _logger.w('Failed to save last sync timestamp: $e');
    }
  }

  Future<String> _getDeviceId() async {
    return DeviceService.getDeviceId();
  }
}

/// Result of a master data sync operation
class MasterSyncResult {
  bool success = false;
  String message = '';
  int employeesSynced = 0;
  bool employeesSuccess = false;
  int blocksSynced = 0;
  bool blocksSuccess = false;
}

/// Result of syncing a single item type
class SyncItemResult {
  final bool success;
  final int count;
  final String? error;

  SyncItemResult({
    required this.success,
    required this.count,
    this.error,
  });
}
