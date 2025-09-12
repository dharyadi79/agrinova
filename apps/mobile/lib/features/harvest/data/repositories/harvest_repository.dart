
import 'dart:io';
import 'dart:math';
import 'package:geolocator/geolocator.dart';
import 'package:logger/logger.dart';

import 'package:agrinova_mobile/core/services/database_service.dart';
import 'package:agrinova_mobile/core/services/graphql_sync_service.dart';
import 'package:agrinova_mobile/core/services/location_service.dart';
import 'package:agrinova_mobile/core/services/camera_service.dart';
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
  Future<List<Employee>> getEmployees({String? divisionId});
  Future<Employee?> getEmployee(String employeeId);
  
  // Block Management
  Future<List<Block>> getBlocks({String? divisionId});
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
  final DatabaseService _databaseService;
  final GraphQLSyncService _syncService;
  final LocationService _locationService;
  final CameraService _cameraService;
  
  static final Logger _logger = Logger();
  static const String _harvestTable = 'harvests';
  static const String _employeeTable = 'employees';
  static const String _blockTable = 'blocks';

  HarvestRepositoryImpl({
    required DatabaseService databaseService,
    required GraphQLSyncService syncService,
    required LocationService locationService,
    required CameraService cameraService,
  })  : _databaseService = databaseService,
        _syncService = syncService,
        _locationService = locationService,
        _cameraService = cameraService;

  @override
  Future<String> createHarvest(Harvest harvest) async {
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

      await _databaseService.insert(_harvestTable, harvestWithLocation.toJson());
      
      // Add to sync queue for offline-first operation
      await _syncService.addToSyncQueue({
        'type': 'harvest_create',
        'data': harvestWithLocation.toJson(),
        'id': harvestId,
      });

      _logger.d('Harvest created: $harvestId');
      return harvestId;
    } catch (e) {
      _logger.e('Error creating harvest: $e');
      rethrow;
    }
  }

  @override
  Future<void> updateHarvest(Harvest harvest) async {
    try {
      final updatedHarvest = harvest.copyWith(
        updatedAt: DateTime.now(),
        isSynced: false,
      );

      await _databaseService.update(
        _harvestTable,
        updatedHarvest.toJson(),
        where: 'id = ?',
        whereArgs: [harvest.id],
      );

      // Add to sync queue
      await _syncService.addToSyncQueue({
        'type': 'harvest_update',
        'data': updatedHarvest.toJson(),
        'id': harvest.id,
      });

      _logger.d('Harvest updated: ${harvest.id}');
    } catch (e) {
      _logger.e('Error updating harvest: $e');
      rethrow;
    }
  }

  @override
  Future<void> deleteHarvest(String harvestId) async {
    try {
      await _databaseService.delete(
        _harvestTable,
        where: 'id = ?',
        whereArgs: [harvestId],
      );

      // Add to sync queue
      await _syncService.addToSyncQueue({
        'type': 'harvest_delete',
        'data': {'id': harvestId},
        'id': harvestId,
      });

      _logger.d('Harvest deleted: $harvestId');
    } catch (e) {
      _logger.e('Error deleting harvest: $e');
      rethrow;
    }
  }

  @override
  Future<Harvest?> getHarvest(String harvestId) async {
    try {
      final results = await _databaseService.query(
        _harvestTable,
        where: 'id = ?',
        whereArgs: [harvestId],
        limit: 1,
      );

      if (results.isEmpty) return null;

      return Harvest.fromJson(results.first);
    } catch (e) {
      _logger.e('Error getting harvest: $e');
      return null;
    }
  }

  @override
  Future<List<Harvest>> getAllHarvests({String? status, String? mandorId}) async {
    try {
      String? whereClause;
      List<dynamic>? whereArgs;

      if (status != null && mandorId != null) {
        whereClause = 'status = ? AND mandorId = ?';
        whereArgs = [status, mandorId];
      } else if (status != null) {
        whereClause = 'status = ?';
        whereArgs = [status];
      } else if (mandorId != null) {
        whereClause = 'mandorId = ?';
        whereArgs = [mandorId];
      }

      final results = await _databaseService.query(
        _harvestTable,
        where: whereClause,
        whereArgs: whereArgs,
        orderBy: 'harvestDate DESC',
      );

      return results.map((json) => Harvest.fromJson(json)).toList();
    } catch (e) {
      _logger.e('Error getting all harvests: $e');
      return [];
    }
  }

  @override
  Future<List<Harvest>> getHarvestsByDate(DateTime date) async {
    try {
      final startOfDay = DateTime(date.year, date.month, date.day);
      final endOfDay = startOfDay.add(const Duration(days: 1));

      final results = await _databaseService.query(
        _harvestTable,
        where: 'harvestDate >= ? AND harvestDate < ?',
        whereArgs: [startOfDay.toIso8601String(), endOfDay.toIso8601String()],
        orderBy: 'harvestDate DESC',
      );

      return results.map((json) => Harvest.fromJson(json)).toList();
    } catch (e) {
      _logger.e('Error getting harvests by date: $e');
      return [];
    }
  }

  @override
  Future<List<Harvest>> getPendingHarvests() async {
    return await getAllHarvests(status: 'PENDING');
  }

  @override
  Future<List<Employee>> getEmployees({String? divisionId}) async {
    try {
      String? whereClause;
      List<dynamic>? whereArgs;

      if (divisionId != null) {
        whereClause = 'divisionId = ? AND isActive = 1';
        whereArgs = [divisionId];
      } else {
        whereClause = 'isActive = 1';
      }

      final results = await _databaseService.query(
        _employeeTable,
        where: whereClause,
        whereArgs: whereArgs,
        orderBy: 'name ASC',
      );

      return results.map((json) => Employee.fromJson(json)).toList();
    } catch (e) {
      _logger.e('Error getting employees: $e');
      return [];
    }
  }

  @override
  Future<Employee?> getEmployee(String employeeId) async {
    try {
      final results = await _databaseService.query(
        _employeeTable,
        where: 'id = ?',
        whereArgs: [employeeId],
        limit: 1,
      );

      if (results.isEmpty) return null;

      return Employee.fromJson(results.first);
    } catch (e) {
      _logger.e('Error getting employee: $e');
      return null;
    }
  }

  @override
  Future<List<Block>> getBlocks({String? divisionId}) async {
    try {
      String? whereClause;
      List<dynamic>? whereArgs;

      if (divisionId != null) {
        whereClause = 'divisionId = ? AND isActive = 1';
        whereArgs = [divisionId];
      } else {
        whereClause = 'isActive = 1';
      }

      final results = await _databaseService.query(
        _blockTable,
        where: whereClause,
        whereArgs: whereArgs,
        orderBy: 'name ASC',
      );

      return results.map((json) => Block.fromJson(json)).toList();
    } catch (e) {
      _logger.e('Error getting blocks: $e');
      return [];
    }
  }

  @override
  Future<Block?> getBlock(String blockId) async {
    try {
      final results = await _databaseService.query(
        _blockTable,
        where: 'id = ?',
        whereArgs: [blockId],
        limit: 1,
      );

      if (results.isEmpty) return null;

      return Block.fromJson(results.first);
    } catch (e) {
      _logger.e('Error getting block: $e');
      return null;
    }
  }

  @override
  Future<String> captureHarvestPhoto() async {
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
    try {
      await _databaseService.update(
        _harvestTable,
        {
          'imageUrl': imagePath,
          'updatedAt': DateTime.now().toIso8601String(),
          'isSynced': false,
        },
        where: 'id = ?',
        whereArgs: [harvestId],
      );

      // Add to sync queue
      await _syncService.addToSyncQueue({
        'type': 'harvest_photo_update',
        'data': {'id': harvestId, 'imageUrl': imagePath},
        'id': harvestId,
      });

      _logger.d('Photo attached to harvest: $harvestId');
    } catch (e) {
      _logger.e('Error attaching photo to harvest: $e');
      rethrow;
    }
  }

  @override
  Future<Position?> getCurrentLocation() async {
    try {
      return await _locationService.getCurrentPosition();
    } catch (e) {
      _logger.w('Could not get current location: $e');
      return null;
    }
  }

  @override
  Future<Map<String, dynamic>> getHarvestStats(DateTime startDate, DateTime endDate) async {
    try {
      final results = await _databaseService.query(
        _harvestTable,
        where: 'harvestDate >= ? AND harvestDate <= ?',
        whereArgs: [startDate.toIso8601String(), endDate.toIso8601String()],
      );

      final harvests = results.map((json) => Harvest.fromJson(json)).toList();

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
    try {
      final startOfDay = DateTime(date.year, date.month, date.day);
      final endOfDay = startOfDay.add(const Duration(days: 1));

      final results = await _databaseService.query(
        _harvestTable,
        where: 'mandorId = ? AND harvestDate >= ? AND harvestDate < ?',
        whereArgs: [mandorId, startOfDay.toIso8601String(), endOfDay.toIso8601String()],
      );

      final harvests = results.map((json) => Harvest.fromJson(json)).toList();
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
        where: 'isSynced = 0',
        orderBy: 'createdAt ASC',
      );

      return results.map((json) => Harvest.fromJson(json)).toList();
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
          'isSynced': true,
          'syncErrorMessage': null,
          'updatedAt': DateTime.now().toIso8601String(),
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
          'isSynced': false,
          'syncErrorMessage': errorMessage,
          'updatedAt': DateTime.now().toIso8601String(),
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
