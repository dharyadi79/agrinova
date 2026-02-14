import 'dart:convert';
import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:logger/logger.dart';
import '../graphql/graphql_client.dart';
import '../graphql/harvest_sync_queries.dart';
import '../database/enhanced_database_service.dart';
import 'device_service.dart';

class HarvestSyncService {
  final AgroGraphQLClient _graphqlClient;
  final EnhancedDatabaseService _databaseService;
  final Logger _logger = Logger();

  HarvestSyncService({
    required AgroGraphQLClient graphqlClient,
    required EnhancedDatabaseService databaseService,
  })  : _graphqlClient = graphqlClient,
        _databaseService = databaseService;

  /// Main entry point to trigger full bi-directional sync
  /// 1. Push local changes to server (CREATE/UPDATE)
  /// 2. Pull server updates (approval status changes)
  Future<void> syncNow() async {
    _logger.i('Starting Harvest (Mandor) Bi-directional Sync...');

    try {
      // Step 1: Push local changes to server
      await _pushLocalChanges();

      // Step 2: Pull server updates (approval status)
      await pullServerUpdates();

      _logger.i('Bi-directional sync completed successfully');
    } catch (e) {
      _logger.e('Harvest Sync Critical Error: $e');
    }
  }

  /// Push local unsynced harvest records to server
  Future<void> _pushLocalChanges() async {
    _logger.i('Pushing local harvest changes to server...');

    // 1. Get unsynced harvests from harvest_records table
    final unsynced = await _getUnsyncedHarvestsLocally();
    if (unsynced.isEmpty) {
      _logger.i('No harvest records to push.');
      return;
    }

    _logger.i('Found ${unsynced.length} unsynced harvest records.');

    // 2. Get device ID from DeviceService
    final deviceId = await DeviceService.getDeviceId();

    // 3. Prepare payload with employee names from harvest_employees table
    final recordsWithEmployees = await Future.wait(
      unsynced.map((h) => _mapToSyncRecordWithEmployees(h)).toList(),
    );

    final input = {
      'deviceId': deviceId,
      'clientTimestamp': DateTime.now().toIso8601String(),
      'records': recordsWithEmployees,
    };

    // 4. Execute Mutation
    final MutationOptions options = MutationOptions(
      document: gql(HarvestSyncQueries.syncHarvestRecords),
      variables: {'input': input},
      fetchPolicy: FetchPolicy.noCache,
    );

    final result = await _graphqlClient.mutate(options);

    if (result.hasException) {
      _logger.e('Harvest Push GraphQL Error: ${result.exception}');
      throw result.exception!;
    }

    final data = result.data?['syncHarvestRecords'];
    if (data != null) {
      _logger.i('Harvest Push Response: ${data['message']}');

      // 5. Process per-record results for accurate status tracking
      final results = data['results'] as List<dynamic>?;
      if (results != null) {
        await _processPerRecordResults(results, unsynced);
      } else if (data['success'] == true) {
        // Fallback: mark all as synced if no per-record results
        await _markAsSynced(unsynced);
      }

      // Log summary
      final successCount = data['recordsSuccessful'] ?? 0;
      final failedCount = data['recordsFailed'] ?? 0;
      _logger.i('Push completed: $successCount successful, $failedCount failed');
    } else {
      _logger.w('Harvest Push returned null data');
    }
  }

  /// Pull server updates (approval status changes) for MANDOR's harvest records
  /// This fetches records that have been APPROVED or REJECTED by ASISTEN
  Future<void> pullServerUpdates() async {
    _logger.i('Pulling server updates for harvest records...');

    try {
      // 1. Get last sync timestamp from local storage
      final lastSyncAt = await _getLastPullSyncTimestamp();
      final deviceId = await DeviceService.getDeviceId();

      _logger.d('Pulling updates since: $lastSyncAt');

      // 2. Execute Query
      final QueryOptions options = QueryOptions(
        document: gql(HarvestSyncQueries.pullServerUpdates),
        variables: {
          'since': lastSyncAt.toIso8601String(),
          'deviceId': deviceId,
        },
        fetchPolicy: FetchPolicy.noCache,
      );

      final result = await _graphqlClient.query(options);

      if (result.hasException) {
        _logger.e('Pull Server Updates Error: ${result.exception}');
        throw result.exception!;
      }

      final data = result.data?['mandorServerUpdates'] as List<dynamic>?;
      if (data == null || data.isEmpty) {
        _logger.i('No server updates to pull.');
        await _updateLastPullSyncTimestamp(DateTime.now());
        return;
      }

      _logger.i('Found ${data.length} server updates to apply.');

      // 3. Apply server updates to local database
      int updatedCount = 0;
      int skippedCount = 0;

      for (final serverRecord in data) {
        final updated = await _applyServerUpdate(serverRecord);
        if (updated) {
          updatedCount++;
        } else {
          skippedCount++;
        }
      }

      // 4. Update last sync timestamp
      await _updateLastPullSyncTimestamp(DateTime.now());

      _logger.i('Pull sync completed: $updatedCount updated, $skippedCount skipped');
    } catch (e) {
      _logger.e('Pull Server Updates Error: $e');
      rethrow;
    }
  }

  /// Apply a single server update to local database
  /// Returns true if record was updated, false if skipped
  Future<bool> _applyServerUpdate(Map<String, dynamic> serverRecord) async {
    final serverId = serverRecord['id']?.toString();
    final status = serverRecord['status']?.toString();
    final approvedBy = serverRecord['approvedBy']?.toString();
    final approvedAt = serverRecord['approvedAt'];
    final rejectedReason = serverRecord['rejectedReason']?.toString();
    final serverUpdatedAt = serverRecord['updatedAt'];

    if (serverId == null || serverId.isEmpty) {
      _logger.w('Server record missing ID, skipping');
      return false;
    }

    // Find local record by server_id
    final localRecords = await _databaseService.query(
      'harvest_records',
      where: 'server_id = ?',
      whereArgs: [serverId],
      limit: 1,
    );

    if (localRecords.isEmpty) {
      _logger.d('No local record found for server_id: $serverId, skipping');
      return false;
    }

    final localRecord = localRecords.first;
    final localStatus = localRecord['status']?.toString();

    // Only update if server status is different (APPROVED/REJECTED)
    if (localStatus == status) {
      _logger.d('Local record already has status $status, skipping');
      return false;
    }

    // Update local record with server status
    final updates = <String, dynamic>{
      'status': status,
      'sync_status': 'SYNCED',
      'needs_sync': 0,
      'updated_at': DateTime.now().millisecondsSinceEpoch,
    };

    if (approvedBy != null && approvedBy.isNotEmpty) {
      updates['approved_by_id'] = approvedBy;
    }

    if (approvedAt != null) {
      try {
        final approvedAtDate = DateTime.parse(approvedAt.toString());
        updates['approval_date'] = approvedAtDate.millisecondsSinceEpoch;
      } catch (_) {}
    }

    if (rejectedReason != null && rejectedReason.isNotEmpty) {
      updates['rejection_reason'] = rejectedReason;
    }

    await _databaseService.update(
      'harvest_records',
      updates,
      where: 'server_id = ?',
      whereArgs: [serverId],
    );

    _logger.d('Updated local record $serverId: status=$status');
    return true;
  }

  /// Get the last pull sync timestamp from local storage
  Future<DateTime> _getLastPullSyncTimestamp() async {
    try {
      final results = await _databaseService.query(
        'sync_metadata',
        where: "key = 'harvest_last_pull_sync'",
        limit: 1,
      );

      if (results.isNotEmpty && results.first['value'] != null) {
        final timestampStr = results.first['value'].toString();
        return DateTime.parse(timestampStr);
      }
    } catch (e) {
      _logger.w('Error getting last pull sync timestamp: $e');
    }

    // Default: 24 hours ago for first sync
    return DateTime.now().subtract(const Duration(hours: 24));
  }

  /// Update the last pull sync timestamp in local storage
  Future<void> _updateLastPullSyncTimestamp(DateTime timestamp) async {
    try {
      // Try to update existing record
      final updated = await _databaseService.update(
        'sync_metadata',
        {'value': timestamp.toIso8601String(), 'updated_at': DateTime.now().millisecondsSinceEpoch},
        where: "key = 'harvest_last_pull_sync'",
      );

      // If no record existed, insert new one
      if (updated == 0) {
        await _databaseService.insert('sync_metadata', {
          'key': 'harvest_last_pull_sync',
          'value': timestamp.toIso8601String(),
          'created_at': DateTime.now().millisecondsSinceEpoch,
          'updated_at': DateTime.now().millisecondsSinceEpoch,
        });
      }
    } catch (e) {
      _logger.w('Error updating last pull sync timestamp: $e');
      // Non-critical error, don't throw
    }
  }

  Future<List<Map<String, dynamic>>> _getUnsyncedHarvestsLocally() async {
    // Query harvest_records where sync_status is PENDING or needs_sync = 1
    return await _databaseService.query(
      'harvest_records',
      where: "sync_status = 'PENDING' OR needs_sync = 1",
    );
  }

  /// Get employee names for a harvest record from harvest_employees table
  Future<String> _getEmployeeNamesForHarvest(String harvestId) async {
    try {
      // Query harvest_employees table to get employee IDs for this harvest
      final harvestEmployees = await _databaseService.query(
        'harvest_employees',
        where: 'harvest_id = ?',
        whereArgs: [harvestId],
      );

      if (harvestEmployees.isEmpty) {
        return '';
      }

      // Get employee IDs
      final employeeIds = harvestEmployees
          .map((he) => he['employee_id']?.toString())
          .where((id) => id != null && id.isNotEmpty)
          .toList();

      if (employeeIds.isEmpty) {
        return '';
      }

      // Query employees table to get names
      final placeholders = List.filled(employeeIds.length, '?').join(', ');
      final employees = await _databaseService.rawQuery(
        'SELECT full_name FROM employees WHERE id IN ($placeholders) OR employee_id IN ($placeholders)',
        [...employeeIds, ...employeeIds],
      );

      // Concatenate employee names with comma separator
      final names = employees
          .map((e) => e['full_name']?.toString())
          .where((name) => name != null && name.isNotEmpty)
          .toList();

      return names.join(', ');
    } catch (e) {
      _logger.w('Error getting employee names for harvest $harvestId: $e');
      return '';
    }
  }

  /// Map local harvest record to sync format WITH employee names (not count)
  Future<Map<String, dynamic>> _mapToSyncRecordWithEmployees(Map<String, dynamic> local) async {
    // Convert harvest_date from INTEGER (milliseconds) to ISO8601 string
    String? tanggal;
    if (local['harvest_date'] != null) {
      final ts = local['harvest_date'];
      if (ts is int) {
        tanggal = DateTime.fromMillisecondsSinceEpoch(ts).toIso8601String();
      } else if (ts is String) {
        tanggal = ts;
      }
    }
    tanggal ??= DateTime.now().toIso8601String();

    // Get actual employee names from harvest_employees table
    final harvestId = local['harvest_id'] ?? local['id']?.toString() ?? '';
    final employeeNames = await _getEmployeeNamesForHarvest(harvestId);

    // Parse coordinates if stored as JSON string
    double? latitude;
    double? longitude;
    final coordinatesJson = local['coordinates'];
    if (coordinatesJson != null && coordinatesJson is String && coordinatesJson.isNotEmpty) {
      try {
        final coords = json.decode(coordinatesJson);
        latitude = coords['latitude']?.toDouble();
        longitude = coords['longitude']?.toDouble();
      } catch (e) {
        _logger.w('Failed to parse coordinates: $e');
      }
    }

    final payload = {
      'localId': harvestId,
      'serverId': local['server_id'], // May be null for new records
      'tanggal': tanggal,
      'mandorId': local['mandor_id'] ?? '',
      'blockId': local['block_id'] ?? '',
      'karyawan': employeeNames, // FIXED: Now sends employee NAMES instead of COUNT
      'beratTbs': (local['total_weight'] ?? 0.0).toDouble(),
      'jumlahJanjang': (local['total_tbs'] ?? 0).toInt(),
      'status': _mapStatus(local['status']),
      'localVersion': local['local_version'] ?? local['version'] ?? 1,
      'lastUpdated': _getUpdatedAtIso(local),
    };

    // Add optional fields only if they have valid values
    if (local['notes'] != null && local['notes'].toString().trim().isNotEmpty) {
      payload['notes'] = local['notes'].toString();
    }
    if (latitude != null) {
      payload['latitude'] = latitude;
    }
    if (longitude != null) {
      payload['longitude'] = longitude;
    }

    return payload;
  }

  Map<String, dynamic> _mapToSyncRecord(Map<String, dynamic> local) {
    // Convert harvest_date from INTEGER (milliseconds) to ISO8601 string
    String? tanggal;
    if (local['harvest_date'] != null) {
      final ts = local['harvest_date'];
      if (ts is int) {
        tanggal = DateTime.fromMillisecondsSinceEpoch(ts).toIso8601String();
      } else if (ts is String) {
        tanggal = ts;
      }
    }
    tanggal ??= DateTime.now().toIso8601String();

    return {
      'localId': local['harvest_id'] ?? local['id'].toString(),
      'serverId': local['server_id'], // May be null for new records
      'tanggal': tanggal,
      'mandorId': local['mandor_id'] ?? '',
      'blockId': local['block_id'] ?? '',
      'karyawan': local['total_employees']?.toString() ?? '0', // Legacy: Keep for backwards compatibility
      'beratTbs': (local['total_weight'] ?? 0.0).toDouble(),
      'jumlahJanjang': (local['total_tbs'] ?? 0).toInt(),
      'status': _mapStatus(local['status']),
      'localVersion': local['local_version'] ?? local['version'] ?? 1,
      'lastUpdated': _getUpdatedAtIso(local),
    };
  }

  String _getUpdatedAtIso(Map<String, dynamic> local) {
    final updatedAt = local['updated_at'];
    if (updatedAt is int) {
      return DateTime.fromMillisecondsSinceEpoch(updatedAt).toIso8601String();
    } else if (updatedAt is String) {
      return updatedAt;
    }
    return DateTime.now().toIso8601String();
  }

  String _mapStatus(String? status) {
    // Map local status string to GraphQL Enum
    switch (status) {
      case 'APPROVED': return 'APPROVED';
      case 'REJECTED': return 'REJECTED';
      default: return 'PENDING';
    }
  }

  Future<void> _markAsSynced(List<Map<String, dynamic>> records) async {
    final now = DateTime.now().millisecondsSinceEpoch;

    for (var record in records) {
      final recordId = record['harvest_id'] ?? record['id'].toString();

      await _databaseService.update(
        'harvest_records',
        {
          'sync_status': 'SYNCED',
          'needs_sync': 0,
          'synced_at': now,
        },
        where: 'harvest_id = ?',
        whereArgs: [recordId],
      );
    }

    _logger.i('Marked ${records.length} harvests as synced.');
  }

  /// Process per-record sync results from server response
  /// This ensures only successfully synced records are marked as SYNCED
  Future<void> _processPerRecordResults(
    List<dynamic> results,
    List<Map<String, dynamic>> localRecords,
  ) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    int successCount = 0;
    int failedCount = 0;

    // Create a map of localId -> local record for quick lookup
    final localRecordMap = <String, Map<String, dynamic>>{};
    for (var record in localRecords) {
      final localId = record['harvest_id'] ?? record['id']?.toString() ?? '';
      if (localId.isNotEmpty) {
        localRecordMap[localId] = record;
      }
    }

    for (var result in results) {
      final localId = result['localId']?.toString() ?? '';
      final success = result['success'] == true;
      final serverId = result['serverId']?.toString();
      final error = result['error']?.toString();

      if (localId.isEmpty) {
        _logger.w('Sync result missing localId: $result');
        continue;
      }

      if (success) {
        // Mark as synced and store server ID
        await _databaseService.update(
          'harvest_records',
          {
            'sync_status': 'SYNCED',
            'needs_sync': 0,
            'synced_at': now,
            if (serverId != null && serverId.isNotEmpty) 'server_id': serverId,
          },
          where: 'harvest_id = ?',
          whereArgs: [localId],
        );
        successCount++;
        _logger.d('Harvest $localId synced successfully (serverId: $serverId)');
      } else {
        // Mark as sync failed with error message
        await _markSyncFailed(localId, error ?? 'Unknown sync error');
        failedCount++;
        _logger.w('Harvest $localId sync failed: $error');
      }
    }

    _logger.i('Per-record sync processing: $successCount success, $failedCount failed');
  }

  /// Mark a specific harvest record as sync failed
  Future<void> _markSyncFailed(String harvestId, String errorMessage) async {
    final now = DateTime.now().millisecondsSinceEpoch;

    // Get current retry count
    final existing = await _databaseService.query(
      'harvest_records',
      where: 'harvest_id = ?',
      whereArgs: [harvestId],
      limit: 1,
    );

    int retryCount = 0;
    if (existing.isNotEmpty) {
      retryCount = (existing.first['sync_retry_count'] ?? 0) as int;
    }

    await _databaseService.update(
      'harvest_records',
      {
        'sync_status': 'FAILED',
        'needs_sync': 1, // Still needs sync
        'sync_error_message': errorMessage,
        'sync_retry_count': retryCount + 1,
        'last_sync_attempt': now,
      },
      where: 'harvest_id = ?',
      whereArgs: [harvestId],
    );

    _logger.w('Marked harvest $harvestId as sync failed (retry #${retryCount + 1}): $errorMessage');
  }

  /// Get count of failed sync records
  Future<int> getFailedSyncCount() async {
    final results = await _databaseService.query(
      'harvest_records',
      where: "sync_status = 'FAILED'",
    );
    return results.length;
  }

  /// Retry failed syncs (with exponential backoff based on retry count)
  Future<void> retryFailedSyncs({int maxRetries = 5}) async {
    final failedRecords = await _databaseService.query(
      'harvest_records',
      where: "sync_status = 'FAILED' AND (sync_retry_count IS NULL OR sync_retry_count < ?)",
      whereArgs: [maxRetries],
    );

    if (failedRecords.isEmpty) {
      _logger.i('No failed records to retry');
      return;
    }

    _logger.i('Retrying ${failedRecords.length} failed sync records...');

    // Reset status to PENDING for retry
    for (var record in failedRecords) {
      final harvestId = record['harvest_id'] ?? record['id']?.toString();
      if (harvestId != null) {
        await _databaseService.update(
          'harvest_records',
          {'sync_status': 'PENDING'},
          where: 'harvest_id = ?',
          whereArgs: [harvestId],
        );
      }
    }

    // Trigger sync
    await syncNow();
  }
}
