
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:geolocator/geolocator.dart';
import 'package:logger/logger.dart';
import 'package:sqflite/sqflite.dart';

import 'package:agrinova_mobile/core/database/enhanced_database_service.dart';
import 'package:agrinova_mobile/core/services/graphql_sync_service.dart';
import 'package:agrinova_mobile/core/services/location_service.dart';
import 'package:agrinova_mobile/core/services/camera_service.dart';
import 'package:agrinova_mobile/core/services/connectivity_service.dart';
import 'package:agrinova_mobile/core/services/jwt_storage_service.dart';
import '../../domain/entities/harvest_entity.dart';

abstract class HarvestRepository {
  // Harvest Management
  Future<String> createHarvest(Harvest harvest);
  Future<void> updateHarvest(Harvest harvest);
  Future<void> deleteHarvest(String harvestId);
  Future<Harvest?> getHarvest(String harvestId);
  Future<List<Harvest>> getAllHarvests({String? status, String? mandorId});
  Future<List<Harvest>> getHarvestsByDate(DateTime date);
  Future<List<Harvest>> getPendingHarvests();
  
  // Employee Management
  Future<List<Employee>> getEmployees({String? query, String? divisionId});
  Future<Employee?> getEmployee(String employeeId);
  
  // Block Management
  Future<List<Block>> getBlocks({String? query, String? divisionId});
  Future<Block?> getBlock(String blockId);
  
  // Image Management
  Future<String> captureHarvestPhoto();
  Future<void> attachPhotoToHarvest(String harvestId, String imagePath);
  
  // Location Services
  Future<Position?> getCurrentLocation();
  
  // Statistics
  Future<Map<String, dynamic>> getHarvestStats(DateTime startDate, DateTime endDate);
  Future<double> getTotalHarvestByMandor(String mandorId, DateTime date);
  
  // Offline Support
  Future<List<Harvest>> getUnsyncedHarvests();
  Future<void> markHarvestAsSynced(String harvestId);
  Future<void> markHarvestSyncFailed(String harvestId, String errorMessage);
}



class HarvestRepositoryImpl implements HarvestRepository {
  final EnhancedDatabaseService _databaseService;
  final GraphQLSyncService _syncService;
  final LocationService _locationService;
  final CameraService _cameraService;
  final ConnectivityService _connectivityService;
  final JWTStorageService _jwtStorageService;
  
  static final Logger _logger = Logger();
  static const String _harvestTable = 'harvest_records';
  static const String _employeeTable = 'employees';
  static const String _blockTable = 'blocks';

  Map<String, dynamic> _toDbMap(Harvest harvest) {
    final harvestId = harvest.id.isEmpty ? _generateHarvestId() : harvest.id;
    
    // Build coordinates JSON if lat/long are available
    String? coordinatesJson;
    if (harvest.latitude != null && harvest.longitude != null) {
      coordinatesJson = json.encode({
        'latitude': harvest.latitude,
        'longitude': harvest.longitude,
      });
    }
    
    return {
      'harvest_id': harvestId,
      'panen_number': harvestId,
      'block_id': harvest.blockId,
      'mandor_id': harvest.mandorId,
      'harvest_date': harvest.harvestDate.millisecondsSinceEpoch,
      'created_at': harvest.createdAt.millisecondsSinceEpoch,
      'updated_at': (harvest.updatedAt ?? DateTime.now()).millisecondsSinceEpoch,
      'status': harvest.status,
      'approved_by_id': harvest.approvedBy,
      'approval_date': harvest.approvedAt != null ? DateTime.tryParse(harvest.approvedAt!)?.millisecondsSinceEpoch : null,
      'rejection_reason': harvest.rejectionReason,
      'notes': harvest.notes,
      'coordinates': coordinatesJson,
      'photo_paths': harvest.imageUrl != null ? '["${harvest.imageUrl}"]' : null,
      'sync_status': harvest.isSynced ? 'SYNCED' : 'PENDING',
      'needs_sync': harvest.isSynced ? 0 : 1,
      'total_weight': harvest.tbsQuantity,
      'total_tbs': harvest.tbsQuantity.toInt(),
      'total_brondolan': 0.0,
      'average_ripeness': harvest.qualityGrade,
    };
  }

  Harvest _fromDbMap(Map<String, dynamic> map) {
    String? imageUrl;
    if (map['photo_paths'] != null) {
      try {
        List<dynamic> photos = json.decode(map['photo_paths']);
        if (photos.isNotEmpty) imageUrl = photos.first;
      } catch (_) {}
    }

    // Parse coordinates JSON for lat/long
    double? lat;
    double? long;
    if (map['coordinates'] != null) {
      try {
        final coords = json.decode(map['coordinates']);
        lat = (coords['latitude'] as num?)?.toDouble();
        long = (coords['longitude'] as num?)?.toDouble();
      } catch (_) {}
    }

    // Get harvest_id (primary identifier)
    final harvestId = map['harvest_id']?.toString() ?? map['id']?.toString() ?? '';

    return Harvest(
      id: harvestId,
      employeeId: '', // Not in harvest_records, maybe joined?
      employeeName: '',
      blockId: map['block_id'] ?? '',
      blockName: '', // Need join
      divisionId: '',
      divisionName: '',
      estateId: '',
      estateName: '',
      tbsQuantity: (map['total_weight'] as num?)?.toDouble() ?? 0.0,
      tbsQuality: 0.0, 
      qualityGrade: map['average_ripeness'] ?? 'B',
      harvestDate: map['harvest_date'] is int 
          ? DateTime.fromMillisecondsSinceEpoch(map['harvest_date'])
          : DateTime.parse(map['harvest_date'].toString()),
      createdAt: map['created_at'] is int
          ? DateTime.fromMillisecondsSinceEpoch(map['created_at'])
          : DateTime.parse(map['created_at'].toString()),
      updatedAt: map['updated_at'] != null 
          ? (map['updated_at'] is int 
              ? DateTime.fromMillisecondsSinceEpoch(map['updated_at'])
              : DateTime.parse(map['updated_at'].toString()))
          : null,
      status: map['status'] ?? 'PENDING',
      approvedBy: map['approved_by_id'],
      rejectionReason: map['rejection_reason'],
      notes: map['notes'],
      latitude: lat,
      longitude: long,
      imageUrl: imageUrl,
      mandorId: map['mandor_id'],
      mandorName: '', // Need join
      isSynced: map['sync_status'] == 'SYNCED',
      syncErrorMessage: map['sync_error_message'],
      companyId: map['company_id'],
      managerId: map['manager_id'],
      asistenId: map['asisten_id'],
    );
  }

  HarvestRepositoryImpl({
    required EnhancedDatabaseService databaseService,
    required GraphQLSyncService syncService,
    required LocationService locationService,
    required CameraService cameraService,
    required ConnectivityService connectivityService,
    required JWTStorageService jwtStorageService,
  })  : _databaseService = databaseService,
        _syncService = syncService,
        _locationService = locationService,
        _cameraService = cameraService,
        _connectivityService = connectivityService,
        _jwtStorageService = jwtStorageService;

  Future<void> _ensureOnlineAccess() async {
    _logger.d('_ensureOnlineAccess: isOnline=${_connectivityService.isOnline}');
    if (_connectivityService.isOnline) return;

    final user = await _jwtStorageService.getUserInfo();
    final role = user?.role?.toLowerCase() ?? '';
    _logger.d('_ensureOnlineAccess: role=$role, offline mode check');

    if (role != 'mandor') {
      _logger.w('Offline access denied for role: $role');
      throw Exception('Mode offline tidak tersedia. Harap periksa koneksi internet Anda.');
    }
    _logger.d('_ensureOnlineAccess: MANDOR offline access allowed');
  }

  @override
  Future<String> createHarvest(Harvest harvest) async {
    await _ensureOnlineAccess();
    try {
      final harvestId = harvest.id.isEmpty ? _generateHarvestId() : harvest.id;
      
      // Get current location if not provided
      Position? position;
      if (harvest.latitude == null || harvest.longitude == null) {
        position = await getCurrentLocation();
      }
      
      final harvestWithLocation = harvest.copyWith(
        id: harvestId,
        latitude: harvest.latitude ?? position?.latitude,
        longitude: harvest.longitude ?? position?.longitude,
        createdAt: DateTime.now(),
        status: 'PENDING',
        isSynced: false,
      );

      final db = await _databaseService.database;
    
    // Insert only into harvest_records (employee data is stored in the record itself)
    await db.insert(_harvestTable, _toDbMap(harvestWithLocation));
      
      
      _logger.d('Harvest created: $harvestId');
      return harvestId;
    } catch (e) {
      _logger.e('Error creating harvest: $e');
      rethrow;
    }
  }

  @override
  Future<void> updateHarvest(Harvest harvest) async {
    await _ensureOnlineAccess();
    try {
      final updatedHarvest = harvest.copyWith(
        updatedAt: DateTime.now(),
        isSynced: false,
      );

      await _databaseService.update(
        _harvestTable,
        _toDbMap(updatedHarvest),
        where: 'id = ?',
        whereArgs: [harvest.id],
      );

      _logger.d('Harvest updated: ${harvest.id}');
    } catch (e) {
      _logger.e('Error updating harvest: $e');
      rethrow;
    }
  }

  @override
  Future<void> deleteHarvest(String harvestId) async {
    await _ensureOnlineAccess();
    try {
      await _databaseService.delete(
        _harvestTable,
        'harvest_id = ?',
        [harvestId],
      );

      _logger.d('Harvest deleted: $harvestId');
    } catch (e) {
      _logger.e('Error deleting harvest: $e');
      rethrow;
    }
  }

  @override
  Future<Harvest?> getHarvest(String harvestId) async {
    await _ensureOnlineAccess();
    try {
      final results = await _databaseService.query(
        _harvestTable,
        where: 'id = ?',
        whereArgs: [harvestId],
        limit: 1,
      );

      if (results.isEmpty) return null;

      return _fromDbMap(results.first);
    } catch (e) {
      _logger.e('Error getting harvest: $e');
      return null;
    }
  }

  @override
  Future<List<Harvest>> getAllHarvests({String? status, String? mandorId}) async {
    await _ensureOnlineAccess();
    try {
      String? whereClause;
      List<dynamic>? whereArgs;

      if (status != null && mandorId != null) {
        whereClause = 'status = ? AND mandor_id = ?';
        whereArgs = [status, mandorId];
      } else if (status != null) {
        whereClause = 'status = ?';
        whereArgs = [status];
      } else if (mandorId != null) {
        whereClause = 'mandor_id = ?';
        whereArgs = [mandorId];
      }

      final results = await _databaseService.query(
        _harvestTable,
        where: whereClause,
        whereArgs: whereArgs,
        orderBy: 'harvest_date DESC',
      );

      return results.map((json) => _fromDbMap(json)).toList();
    } catch (e) {
      _logger.e('Error getting all harvests: $e');
      return [];
    }
  }

  @override
  Future<List<Harvest>> getHarvestsByDate(DateTime date) async {
    await _ensureOnlineAccess();
    try {
      final startOfDay = DateTime(date.year, date.month, date.day);
      final endOfDay = startOfDay.add(const Duration(days: 1));

      final results = await _databaseService.query(
        _harvestTable,
        where: 'harvest_date >= ? AND harvest_date < ?',
        whereArgs: [startOfDay.millisecondsSinceEpoch, endOfDay.millisecondsSinceEpoch],
        orderBy: 'harvest_date DESC',
      );

      return results.map((json) => _fromDbMap(json)).toList();
    } catch (e) {
      _logger.e('Error getting harvests by date: $e');
      return [];
    }
  }

  @override
  Future<List<Harvest>> getPendingHarvests() async {
    await _ensureOnlineAccess();
    return await getAllHarvests(status: 'PENDING');
  }

  // Helper mapping methods
  Employee _employeeFromDb(Map<String, dynamic> map) {
    return Employee(
      id: map['employee_id']?.toString() ?? map['id']?.toString() ?? '',
      name: map['full_name'],
      code: map['employee_code'] ?? map['employee_id'] ?? '',
      divisionId: '',
      divisionName: '',
      role: map['position'] ?? '',
      isActive: map['is_active'] == 1,
      createdAt: map['created_at'] != null
          ? DateTime.fromMillisecondsSinceEpoch(map['created_at'])
          : DateTime.now(),
    );
  }

  Block _blockFromDb(Map<String, dynamic> map) {
    _logger.d('_blockFromDb raw map: $map');
    final area = map['area_hectares'] ?? map['area'] ?? 0.0;
    return Block(
      id: map['block_id']?.toString() ?? map['id']?.toString() ?? '',
      name: map['name']?.toString() ?? '',
      code: map['code']?.toString() ?? '',
      divisionId: map['division_id']?.toString() ?? '',
      divisionName: '',
      estateId: '',
      estateName: '',
      area: (area is num) ? area.toDouble() : 0.0,
      plantYear: map['planting_year'] ?? 0,
      varietyType: map['variety_type']?.toString() ?? '',
      isActive: map['is_active'] == 1,
    );
  }

  @override
  Future<List<Employee>> getEmployees({String? query, String? divisionId}) async {
    await _ensureOnlineAccess();
    try {
      String whereClause = 'is_active = 1';
      List<dynamic> whereArgs = [];

      if (query != null && query.isNotEmpty) {
        whereClause += ' AND (full_name LIKE ? OR employee_id LIKE ?)';
        whereArgs.add('%$query%');
        whereArgs.add('%$query%');
      }

      final db = await _databaseService.database;
      final results = await db.query(
        _employeeTable,
        where: whereClause,
        whereArgs: whereArgs,
        orderBy: 'full_name ASC',
      );

      _logger.d('getEmployees query result count: ${results.length}');
      if (results.isNotEmpty) {
        _logger.d('First employee raw data: ${results.first}');
      }

      // Employees are synced from server via MandorMasterSyncService
      final employees = results.map((json) => _employeeFromDb(json)).toList();
      _logger.d('Mapped employees count: ${employees.length}');

      return employees;
    } catch (e) {
      _logger.e('Error getting employees: $e');
      return [];
    }
  }

  @override
  Future<Employee?> getEmployee(String employeeId) async {
    await _ensureOnlineAccess();
    try {
      final db = await _databaseService.database;
      final results = await db.query(
        _employeeTable,
        where: 'id = ?',
        whereArgs: [employeeId],
        limit: 1,
      );

      if (results.isEmpty) {
         return null;
      }

      return _employeeFromDb(results.first);
    } catch (e) {
      _logger.e('Error getting employee: $e');
      return null;
    }
  }

  @override
  Future<List<Block>> getBlocks({String? query, String? divisionId}) async {
    await _ensureOnlineAccess();
    try {
      String whereClause = 'is_active = 1';
      List<dynamic> whereArgs = [];

      if (divisionId != null && divisionId.isNotEmpty) {
        whereClause += ' AND division_id = ?';
        whereArgs.add(divisionId);
      }

      if (query != null && query.isNotEmpty) {
        whereClause += ' AND (name LIKE ? OR code LIKE ?)';
        whereArgs.add('%$query%');
        whereArgs.add('%$query%');
      }

      final db = await _databaseService.database;
      final results = await db.query(
        _blockTable,
        where: whereClause,
        whereArgs: whereArgs,
        orderBy: 'name ASC',
      );

      _logger.d('getBlocks query result count: ${results.length}');
      if (results.isNotEmpty) {
        _logger.d('First block raw data: ${results.first}');
      }

      // Blocks are synced from server via MandorMasterSyncService
      final blocks = results.map((json) => _blockFromDb(json)).toList();
      _logger.d('Mapped blocks count: ${blocks.length}');

      return blocks;
    } catch (e) {
      _logger.e('Error getting blocks: $e');
      return [];
    }
  }
  
  // Note: Master data (employees, blocks) are synced from server via MandorMasterSyncService

  @override
  Future<Block?> getBlock(String blockId) async {
    await _ensureOnlineAccess();
    try {
      final results = await _databaseService.query(
        _blockTable,
        where: 'id = ?',
        whereArgs: [blockId],
        limit: 1,
      );

      if (results.isEmpty) return null;

      return _blockFromDb(results.first);
    } catch (e) {
      _logger.e('Error getting block: $e');
      return null;
    }
  }

  @override
  Future<String> captureHarvestPhoto() async {
    // Camera works offline, but if the flow is restricted, maybe this should be too?
    // But captureHarvestPhoto is usually called during createHarvest flow.
    // If createHarvest is blocked, this might not be reached or useful.
    // I'll leave it as is for now, or add check if strict.
    // Let's add check for consistency.
    await _ensureOnlineAccess();
    try {
      final imageFile = await _cameraService.takePicture();
      if (imageFile != null) {
        return imageFile.path;
      }
      throw Exception('No image captured');
    } catch (e) {
      _logger.e('Error capturing harvest photo: $e');
      rethrow;
    }
  }

  @override
  Future<void> attachPhotoToHarvest(String harvestId, String imagePath) async {
    await _ensureOnlineAccess();
    try {
      await _databaseService.update(
        _harvestTable,
        {
          'photo_paths': '["$imagePath"]',
          'updated_at': DateTime.now().millisecondsSinceEpoch,
          'sync_status': 'PENDING',
        },
        where: 'harvest_id = ?',
        whereArgs: [harvestId],
      );

      
      _logger.d('Photo attached to harvest: $harvestId');
    } catch (e) {
      _logger.e('Error attaching photo to harvest: $e');
      rethrow;
    }
  }

  @override
  Future<Position?> getCurrentLocation() async {
    // Location service itself doesn't need internet, but if we restrict "Offline First" app usage...
    // I'll leave this one open as it's a utility.
    try {
      return await _locationService.getCurrentPosition();
    } catch (e) {
      _logger.w('Could not get current location: $e');
      return null;
    }
  }

  @override
  Future<Map<String, dynamic>> getHarvestStats(DateTime startDate, DateTime endDate) async {
    await _ensureOnlineAccess();
    try {
      final results = await _databaseService.query(
        _harvestTable,
        where: 'harvest_date >= ? AND harvest_date <= ?',
        whereArgs: [startDate.millisecondsSinceEpoch, endDate.millisecondsSinceEpoch],
      );

      final harvests = results.map((json) => _fromDbMap(json)).toList();

      return {
        'totalHarvests': harvests.length,
        'totalQuantity': harvests.fold<double>(0, (sum, h) => sum + h.tbsQuantity),
        'averageQuality': harvests.isEmpty ? 0 : harvests.fold<double>(0, (sum, h) => sum + h.tbsQuality) / harvests.length,
        'pendingCount': harvests.where((h) => h.status == 'PENDING').length,
        'approvedCount': harvests.where((h) => h.status == 'APPROVED').length,
        'rejectedCount': harvests.where((h) => h.status == 'REJECTED').length,
        'uniqueEmployees': harvests.map((h) => h.employeeId).toSet().length,
        'uniqueBlocks': harvests.map((h) => h.blockId).toSet().length,
      };
    } catch (e) {
      _logger.e('Error getting harvest stats: $e');
      return {};
    }
  }

  @override
  Future<double> getTotalHarvestByMandor(String mandorId, DateTime date) async {
    await _ensureOnlineAccess();
    try {
      final startOfDay = DateTime(date.year, date.month, date.day);
      final endOfDay = startOfDay.add(const Duration(days: 1));

      final results = await _databaseService.query(
        _harvestTable,
        where: 'mandor_id = ? AND harvest_date >= ? AND harvest_date < ?',
        whereArgs: [mandorId, startOfDay.millisecondsSinceEpoch, endOfDay.millisecondsSinceEpoch],
      );

      final harvests = results.map((json) => _fromDbMap(json)).toList();
      return harvests.fold<double>(0, (sum, harvest) => sum + harvest.tbsQuantity);
    } catch (e) {
      _logger.e('Error getting total harvest by mandor: $e');
      return 0.0;
    }
  }

  @override
  Future<List<Harvest>> getUnsyncedHarvests() async {
    try {
      final results = await _databaseService.query(
        _harvestTable,
        where: "sync_status = 'PENDING'",
        orderBy: 'created_at ASC',
      );

      return results.map((json) => _fromDbMap(json)).toList();
    } catch (e) {
      _logger.e('Error getting unsynced harvests: $e');
      return [];
    }
  }

  @override
  Future<void> markHarvestAsSynced(String harvestId) async {
    try {
      await _databaseService.update(
        _harvestTable,
        {
          'sync_status': 'SYNCED',
          'sync_error_message': null,
          'updated_at': DateTime.now().toIso8601String(),
          'synced_at': DateTime.now().millisecondsSinceEpoch,
        },
        where: 'id = ?',
        whereArgs: [harvestId],
      );

      _logger.d('Harvest marked as synced: $harvestId');
    } catch (e) {
      _logger.e('Error marking harvest as synced: $e');
      rethrow;
    }
  }

  @override
  Future<void> markHarvestSyncFailed(String harvestId, String errorMessage) async {
    try {
      await _databaseService.update(
        _harvestTable,
        {
          'sync_status': 'PENDING', // Still pending but with error
          'sync_error_message': errorMessage,
          'updated_at': DateTime.now().toIso8601String(),
        },
        where: 'id = ?',
        whereArgs: [harvestId],
      );

      _logger.w('Harvest sync failed: $harvestId - $errorMessage');
    } catch (e) {
      _logger.e('Error marking harvest sync failed: $e');
      rethrow;
    }
  }

  // Private helper methods
  String _generateHarvestId() {
    final timestamp = DateTime.now().millisecondsSinceEpoch;
    final random = Random().nextInt(9999);
    return 'HRV-$timestamp-$random';
  }
}
