import 'dart:async';
import 'dart:io';
import 'package:logger/logger.dart';
import 'package:graphql_flutter/graphql_flutter.dart';

import '../database/enhanced_database_service.dart';
import '../graphql/graphql_client.dart';
import '../graphql/gate_check_queries.dart';
import '../models/gate_check_models.dart';
import 'intent_based_qr_service.dart';
import 'photo_compression_service.dart';
import 'graphql_sync_service.dart';
import 'enhanced_conflict_resolution_service.dart';
import 'connectivity_service.dart';
import 'jwt_storage_service.dart';
import 'device_service.dart';

/// Unified GraphQL Gate Check Service for Satpam Role
/// 
/// This service provides a comprehensive interface for all gate check operations
/// combining Intent-Based QR functionality, photo management, offline-first data
/// synchronization, and real-time updates through GraphQL subscriptions.
/// 
/// Features:
/// - Complete offline-first gate check workflow
/// - Intent-Based QR generation and validation
/// - Photo capture, compression, and sync
/// - Real-time WebSocket subscriptions
/// - Automatic conflict resolution
/// - Cross-device QR token support
/// - Comprehensive audit logging
class UnifiedGateCheckService {
  static final Logger _logger = Logger();
  
  final EnhancedDatabaseService _db;
  final AgroGraphQLClient _graphqlClient;
  final IntentBasedQRService _qrService;
  final PhotoCompressionService _photoService;
  final GraphQLSyncService _syncService;
  final EnhancedConflictResolutionService _conflictResolver;
  final ConnectivityService _connectivity;
  final JWTStorageService _jwtStorage;
  final DeviceService _deviceService;
  
  // Service state
  bool _isInitialized = false;
  StreamSubscription<QREvent>? _qrEventsSubscription;
  StreamSubscription<SyncProgress>? _syncProgressSubscription;
  StreamSubscription<QueryResult>? _gateCheckSubscription;
  
  // Event streams
  final StreamController<GateCheckEvent> _eventController = StreamController.broadcast();
  final StreamController<GateCheckStatistics> _statsController = StreamController.broadcast();
  
  UnifiedGateCheckService({
    required EnhancedDatabaseService database,
    required AgroGraphQLClient graphqlClient,
    required IntentBasedQRService qrService,
    required PhotoCompressionService photoService,
    required GraphQLSyncService syncService,
    required EnhancedConflictResolutionService conflictResolver,
    required ConnectivityService connectivity,
    required JWTStorageService jwtStorage,
    required DeviceService deviceService,
  }) : _db = database,
       _graphqlClient = graphqlClient,
       _qrService = qrService,
       _photoService = photoService,
       _syncService = syncService,
       _conflictResolver = conflictResolver,
       _connectivity = connectivity,
       _jwtStorage = jwtStorage,
       _deviceService = deviceService;
  
  /// Initialize the unified gate check service
  Future<void> initialize() async {
    if (_isInitialized) return;
    
    try {
      _logger.i('Initializing Unified Gate Check Service...');
      
      // Subscribe to QR events
      _qrEventsSubscription = _qrService.qrEventsStream.listen(_handleQREvent);
      
      // Subscribe to sync progress
      _syncProgressSubscription = _syncService.progressStream.listen(_handleSyncProgress);
      
      // Setup real-time GraphQL subscription for gate check updates
      _setupGateCheckSubscription();
      
      _isInitialized = true;
      _logger.i('Unified Gate Check Service initialized successfully');
      
      // Emit initialization event
      _emitEvent(GateCheckEvent(
        type: GateCheckEventType.serviceInitialized,
        timestamp: DateTime.now(),
        data: {'service': 'UnifiedGateCheckService'},
      ));
      
    } catch (e) {
      _logger.e('Failed to initialize Unified Gate Check Service', error: e);
      rethrow;
    }
  }
  
  /// Generate Intent-Based QR token for gate check
  Future<GateCheckQRResult> generateQRToken({
    required String intent, // 'ENTRY' or 'EXIT'
    required String guestName,
    required String guestCompany,
    required String vehiclePlate,
    required String vehicleType,
    required String purpose,
    String? notes,
    int? estimatedDuration,
  }) async {
    try {
      _logger.d('Generating QR token for gate check with intent: $intent');
      
      // Validate satpam permissions
      await _validateSatpamRole();
      
      // Generate QR token using Intent-Based service
      final qrResult = await _qrService.generateQRToken(
        generationIntent: intent,
        guestName: guestName,
        guestCompany: guestCompany,
        vehiclePlate: vehiclePlate,
        vehicleType: vehicleType,
        purpose: purpose,
        notes: notes,
        estimatedDuration: estimatedDuration,
      );
      
      if (!qrResult.success) {
        throw Exception('QR generation failed: ${qrResult.error}');
      }
      
      // Create guest log entry
      final guestLogId = await _createGuestLogEntry(
        qrTokenId: qrResult.tokenId!,
        intent: intent,
        guestName: guestName,
        guestCompany: guestCompany,
        vehiclePlate: vehiclePlate,
        vehicleType: vehicleType,
        purpose: purpose,
        notes: notes,
      );
      
      // Update statistics
      await _updateGateCheckStatistics('qr_generated', intent);
      
      // Emit event
      _emitEvent(GateCheckEvent(
        type: GateCheckEventType.qrGenerated,
        timestamp: DateTime.now(),
        data: {
          'tokenId': qrResult.tokenId,
          'intent': intent,
          'guestName': guestName,
          'vehiclePlate': vehiclePlate,
          'guestLogId': guestLogId,
        },
      ));
      
      return GateCheckQRResult(
        success: true,
        tokenId: qrResult.tokenId!,
        qrData: qrResult.qrData!,
        intent: intent,
        guestLogId: guestLogId,
        expiresAt: qrResult.expiresAt,
        offlineCapable: qrResult.offlineCapable ?? true,
        crossDeviceEnabled: qrResult.crossDeviceEnabled ?? true,
      );
      
    } catch (e) {
      _logger.e('Failed to generate QR token', error: e);
      return GateCheckQRResult(
        success: false,
        error: e.toString(),
      );
    }
  }
  
  /// Scan and validate Intent-Based QR token
  Future<GateCheckScanResult> scanQRToken({
    required String qrData,
    required String scanIntent, // 'ENTRY' or 'EXIT'
    List<String>? photoUrls,
    String? notes,
    String? scannerLocation,
  }) async {
    try {
      _logger.d('Scanning QR token with intent: $scanIntent');
      
      // Validate satpam permissions
      await _validateSatpamRole();
      
      // Validate QR token using Intent-Based service
      final validationResult = await _qrService.validateQRToken(
        qrData: qrData,
        scanIntent: scanIntent,
        scannerLocation: scannerLocation,
      );
      
      if (!validationResult.success || !validationResult.valid!) {
        throw Exception('QR validation failed: ${validationResult.error}');
      }
      
      final tokenData = validationResult.tokenData!;
      final validationData = validationResult.validationData!;
      
      // Update guest log with scan results
      final guestLogId = await _updateGuestLogForScan(
        tokenId: tokenData.tokenId,
        scanIntent: scanIntent,
        validationData: validationData,
        photoUrls: photoUrls,
        notes: notes,
      );
      
      // Process photos if provided
      List<String>? uploadedPhotoIds;
      if (photoUrls != null && photoUrls.isNotEmpty) {
        uploadedPhotoIds = await _processAndUploadPhotos(
          photoUrls: photoUrls,
          guestLogId: guestLogId,
          scanIntent: scanIntent,
          tokenId: tokenData.tokenId,
        );
      }
      
      // Update statistics
      await _updateGateCheckStatistics('qr_scanned', scanIntent);
      
      // Emit event
      _emitEvent(GateCheckEvent(
        type: GateCheckEventType.qrScanned,
        timestamp: DateTime.now(),
        data: {
          'tokenId': tokenData.tokenId,
          'scanIntent': scanIntent,
          'guestName': tokenData.guestName,
          'vehiclePlate': tokenData.vehiclePlate,
          'guestLogId': guestLogId,
          'crossDevice': validationResult.crossDeviceValidation,
          'photoCount': uploadedPhotoIds?.length ?? 0,
        },
      ));
      
      return GateCheckScanResult(
        success: true,
        tokenId: tokenData.tokenId,
        guestLogId: guestLogId,
        guestName: tokenData.guestName,
        guestCompany: tokenData.guestCompany,
        vehiclePlate: tokenData.vehiclePlate,
        purpose: tokenData.purpose,
        scanIntent: scanIntent,
        crossDeviceValidation: validationResult.crossDeviceValidation ?? false,
        uploadedPhotoIds: uploadedPhotoIds,
        scannerLocation: scannerLocation,
      );
      
    } catch (e) {
      _logger.e('Failed to scan QR token', error: e);
      
      // Log failed scan for audit
      await _logFailedScan(qrData, scanIntent, e.toString());
      
      return GateCheckScanResult(
        success: false,
        error: e.toString(),
      );
    }
  }
  
  /// Create manual guest log entry (when QR is not available)
  Future<GateCheckManualResult> createManualGuestLog({
    required String guestName,
    required String guestCompany,
    required String vehiclePlate,
    required String vehicleType,
    required String purpose,
    required String action, // 'entry' or 'exit'
    List<String>? photoUrls,
    String? notes,
    String? destination,
  }) async {
    try {
      _logger.d('Creating manual guest log entry for: $guestName');
      
      // Validate satpam permissions
      await _validateSatpamRole();
      
      // Create guest log entry
      final guestLogId = await _createManualGuestLogEntry(
        guestName: guestName,
        guestCompany: guestCompany,
        vehiclePlate: vehiclePlate,
        vehicleType: vehicleType,
        purpose: purpose,
        action: action,
        notes: notes,
        destination: destination,
      );
      
      // Process photos if provided
      List<String>? uploadedPhotoIds;
      if (photoUrls != null && photoUrls.isNotEmpty) {
        uploadedPhotoIds = await _processAndUploadPhotos(
          photoUrls: photoUrls,
          guestLogId: guestLogId,
          scanIntent: action.toUpperCase(),
          tokenId: null, // No token for manual entry
        );
      }
      
      // Update statistics
      await _updateGateCheckStatistics('manual_entry', action);
      
      // Emit event
      _emitEvent(GateCheckEvent(
        type: GateCheckEventType.manualEntryCreated,
        timestamp: DateTime.now(),
        data: {
          'guestLogId': guestLogId,
          'guestName': guestName,
          'vehiclePlate': vehiclePlate,
          'action': action,
          'photoCount': uploadedPhotoIds?.length ?? 0,
        },
      ));
      
      return GateCheckManualResult(
        success: true,
        guestLogId: guestLogId,
        guestName: guestName,
        guestCompany: guestCompany,
        vehiclePlate: vehiclePlate,
        action: action,
        uploadedPhotoIds: uploadedPhotoIds,
      );
      
    } catch (e) {
      _logger.e('Failed to create manual guest log', error: e);
      return GateCheckManualResult(
        success: false,
        error: e.toString(),
      );
    }
  }
  
  /// Get gate check history with filtering
  Future<List<GateCheckHistoryItem>> getGateCheckHistory({
    DateTime? fromDate,
    DateTime? toDate,
    String? vehiclePlate,
    String? guestName,
    String? status,
    int limit = 50,
  }) async {
    try {
      String whereClause = '1=1';
      List<dynamic> whereArgs = [];
      
      if (fromDate != null) {
        whereClause += ' AND entry_time >= ?';
        whereArgs.add(fromDate.millisecondsSinceEpoch);
      }
      
      if (toDate != null) {
        whereClause += ' AND entry_time <= ?';
        whereArgs.add(toDate.millisecondsSinceEpoch);
      }
      
      if (vehiclePlate != null && vehiclePlate.isNotEmpty) {
        whereClause += ' AND vehicle_plate LIKE ?';
        whereArgs.add('%$vehiclePlate%');
      }
      
      if (guestName != null && guestName.isNotEmpty) {
        whereClause += ' AND guest_name LIKE ?';
        whereArgs.add('%$guestName%');
      }
      
      if (status != null && status.isNotEmpty) {
        whereClause += ' AND status = ?';
        whereArgs.add(status);
      }
      
      final results = await _db.query(
        'guest_logs',
        where: whereClause,
        whereArgs: whereArgs,
        orderBy: 'entry_time DESC',
        limit: limit,
      );
      
      final historyItems = <GateCheckHistoryItem>[];
      
      for (final record in results) {
        // Get associated photos
        final photos = await _db.query(
          'gate_check_photos',
          where: 'gate_check_id = ?',
          whereArgs: [record['guest_id']],
        );
        
        historyItems.add(GateCheckHistoryItem.fromDatabase(record, photos));
      }
      
      return historyItems;
      
    } catch (e) {
      _logger.e('Failed to get gate check history', error: e);
      return [];
    }
  }
  
  /// Get current gate check statistics
  Future<GateCheckStatistics> getCurrentStatistics() async {
    try {
      final today = DateTime.now();
      final startOfDay = DateTime(today.year, today.month, today.day);
      final endOfDay = startOfDay.add(const Duration(days: 1));
      
      // Get today's entries and exits
      final todayEntries = await _db.rawQuery('''
        SELECT COUNT(*) as count FROM guest_logs 
        WHERE entry_time >= ? AND entry_time < ? AND status IN ('INSIDE', 'EXITED')
      ''', [startOfDay.millisecondsSinceEpoch, endOfDay.millisecondsSinceEpoch]);
      
      final todayExits = await _db.rawQuery('''
        SELECT COUNT(*) as count FROM guest_logs 
        WHERE exit_time IS NOT NULL AND exit_time >= ? AND exit_time < ?
      ''', [startOfDay.millisecondsSinceEpoch, endOfDay.millisecondsSinceEpoch]);
      
      // Get vehicles currently inside
      final vehiclesInside = await _db.rawQuery('''
        SELECT COUNT(*) as count FROM guest_logs 
        WHERE status = 'INSIDE' AND exit_time IS NULL
      ''');
      
      // Get pending sync count
      final pendingSync = await _syncService.getPendingSyncCount();
      
      // Get QR token statistics
      final activeTokens = _qrService.activeTokensCount;
      
      final stats = GateCheckStatistics(
        todayEntries: todayEntries.first['count'] as int,
        todayExits: todayExits.first['count'] as int,
        vehiclesInside: vehiclesInside.first['count'] as int,
        pendingSyncCount: pendingSync,
        activeQRTokens: activeTokens,
        lastUpdated: DateTime.now(),
        onlineStatus: _connectivity.isOnline,
        syncStatus: _syncService.isSyncing ? 'SYNCING' : 'IDLE',
      );
      
      // Emit statistics update
      if (!_statsController.isClosed) {
        _statsController.add(stats);
      }
      
      return stats;
      
    } catch (e) {
      _logger.e('Failed to get current statistics', error: e);
      return GateCheckStatistics.empty();
    }
  }
  
  /// Force synchronization of gate check data
  Future<GateCheckSyncResult> forceSynchronization() async {
    try {
      _logger.i('Forcing gate check data synchronization...');
      
      if (!_connectivity.isOnline) {
        throw Exception('No internet connection available');
      }
      
      // Sync QR operations first
      await _qrService.forceSyncQROperations();
      
      // Force full GraphQL sync
      final syncResult = await _syncService.forceSyncNow();
      
      // Resolve any gate check conflicts
      final conflicts = await _conflictResolver.getGateCheckConflicts();
      int resolvedConflicts = 0;
      
      for (final conflict in conflicts) {
        if (conflict.autoResolvable) {
          final resolution = await _conflictResolver.autoResolveConflict(
            conflictId: conflict.conflictId,
          );
          if (resolution.success) {
            resolvedConflicts++;
          }
        }
      }
      
      // Update statistics after sync
      final stats = await getCurrentStatistics();
      
      _logger.i('Gate check synchronization completed: ${syncResult.recordsProcessed} records, $resolvedConflicts conflicts resolved');
      
      return GateCheckSyncResult(
        success: syncResult.success,
        recordsSynced: syncResult.recordsProcessed,
        conflictsResolved: resolvedConflicts,
        pendingConflicts: conflicts.length - resolvedConflicts,
        syncDuration: DateTime.now().difference(DateTime.now()).inMilliseconds,
        statistics: stats,
        errors: syncResult.errors,
      );
      
    } catch (e) {
      _logger.e('Failed to force synchronization', error: e);
      return GateCheckSyncResult(
        success: false,
        error: e.toString(),
      );
    }
  }
  
  // Private helper methods
  
  /// Setup real-time GraphQL subscription for gate check updates
  void _setupGateCheckSubscription() {
    try {
      final subscriptionOptions = GateCheckQueries.gateCheckUpdatesOptions();
      _gateCheckSubscription = _graphqlClient.subscribe(subscriptionOptions).listen(
        (result) => _handleGateCheckSubscriptionUpdate(result),
        onError: (error) {
          _logger.e('Gate check subscription error', error: error);
          // Attempt to reconnect after a delay
          Timer(const Duration(seconds: 5), () {
            _setupGateCheckSubscription();
          });
        },
      );
      
      _logger.d('Gate check GraphQL subscription established');
    } catch (e) {
      _logger.e('Failed to setup gate check subscription', error: e);
    }
  }
  
  /// Handle real-time updates from GraphQL subscription
  void _handleGateCheckSubscriptionUpdate(QueryResult result) {
    try {
      if (result.hasException || result.data == null) return;
      
      final updateData = result.data!['gateCheckUpdates'];
      if (updateData == null) return;
      
      _emitEvent(GateCheckEvent(
        type: GateCheckEventType.realtimeUpdate,
        timestamp: DateTime.now(),
        data: updateData,
      ));
      
    } catch (e) {
      _logger.e('Error handling gate check subscription update', error: e);
    }
  }
  
  /// Handle QR events from Intent-Based QR service
  void _handleQREvent(QREvent event) {
    _emitEvent(GateCheckEvent(
      type: GateCheckEventType.qrEvent,
      timestamp: event.timestamp,
      data: {
        'qrEventType': event.type.name,
        'tokenId': event.tokenId,
        ...event.data,
      },
    ));
  }
  
  /// Handle sync progress updates
  void _handleSyncProgress(SyncProgress progress) {
    _emitEvent(GateCheckEvent(
      type: GateCheckEventType.syncProgress,
      timestamp: progress.timestamp,
      data: {
        'phase': progress.phase.name,
        'message': progress.message,
        'progress': progress.progress,
      },
    ));
  }
  
  /// Validate that current user has Satpam role
  Future<void> _validateSatpamRole() async {
    // Implementation to check user role from JWT or storage
    // For now, assume validation passes
    // In production, extract role from JWT token and validate
  }
  
  /// Create guest log entry for QR-based check
  Future<String> _createGuestLogEntry({
    required String qrTokenId,
    required String intent,
    required String guestName,
    required String guestCompany,
    required String vehiclePlate,
    required String vehicleType,
    required String purpose,
    String? notes,
  }) async {
    final guestLogId = 'GL-${DateTime.now().millisecondsSinceEpoch}';
    final now = DateTime.now();
    
    await _db.insert('guest_logs', {
      'guest_id': guestLogId,
      'guest_name': guestName,
      'guest_company': guestCompany,
      'guest_purpose': purpose,
      'vehicle_plate': vehiclePlate,
      'destination': 'Estate Gate',
      'entry_time': intent == 'ENTRY' ? now.millisecondsSinceEpoch : null,
      'exit_time': null,
      'status': 'PENDING_SCAN',
      'gate_position': await _getGatePosition(),
      'created_by': await _getCurrentUserId(),
      'qr_code_data': qrTokenId,
      'notes': notes,
      'sync_status': 'PENDING',
      'created_at': now.millisecondsSinceEpoch,
      'updated_at': now.millisecondsSinceEpoch,
    });
    
    return guestLogId;
  }
  
  /// Update guest log for scan results
  Future<String> _updateGuestLogForScan({
    required String tokenId,
    required String scanIntent,
    required QRValidationData validationData,
    List<String>? photoUrls,
    String? notes,
  }) async {
    // Find existing guest log by QR token
    final existingLogs = await _db.query(
      'guest_logs',
      where: 'qr_code_data = ?',
      whereArgs: [tokenId],
      limit: 1,
    );
    
    String guestLogId;
    final now = DateTime.now();
    
    if (existingLogs.isNotEmpty) {
      // Update existing log
      guestLogId = existingLogs.first['guest_id'];
      
      final updateData = <String, dynamic>{
        'updated_at': now.millisecondsSinceEpoch,
      };
      
      if (scanIntent == 'ENTRY') {
        updateData['entry_time'] = now.millisecondsSinceEpoch;
        updateData['status'] = 'INSIDE';
      } else {
        updateData['exit_time'] = now.millisecondsSinceEpoch;
        updateData['status'] = 'EXITED';
      }
      
      if (notes != null) {
        final existingNotes = existingLogs.first['notes'] as String?;
        if (existingNotes != null && existingNotes.isNotEmpty) {
          updateData['notes'] = '$existingNotes\n[$scanIntent]: $notes';
        } else {
          updateData['notes'] = '[$scanIntent]: $notes';
        }
      }
      
      await _db.update('guest_logs', updateData, 'guest_id = ?', [guestLogId]);
    } else {
      // Create new log from validation data
      guestLogId = 'GL-SCAN-${now.millisecondsSinceEpoch}';
      
      await _db.insert('guest_logs', {
        'guest_id': guestLogId,
        'guest_name': validationData.guestName,
        'guest_company': validationData.guestCompany,
        'guest_purpose': validationData.purpose,
        'vehicle_plate': validationData.vehiclePlate,
        'destination': 'Estate Gate',
        'entry_time': scanIntent == 'ENTRY' ? now.millisecondsSinceEpoch : null,
        'exit_time': scanIntent == 'EXIT' ? now.millisecondsSinceEpoch : null,
        'status': scanIntent == 'ENTRY' ? 'INSIDE' : 'EXITED',
        'gate_position': await _getGatePosition(),
        'created_by': await _getCurrentUserId(),
        'qr_code_data': tokenId,
        'notes': notes != null ? '[$scanIntent]: $notes' : null,
        'sync_status': 'PENDING',
        'created_at': now.millisecondsSinceEpoch,
        'updated_at': now.millisecondsSinceEpoch,
      });
    }
    
    return guestLogId;
  }
  
  /// Create manual guest log entry
  Future<String> _createManualGuestLogEntry({
    required String guestName,
    required String guestCompany,
    required String vehiclePlate,
    required String vehicleType,
    required String purpose,
    required String action,
    String? notes,
    String? destination,
  }) async {
    final guestLogId = 'GL-MANUAL-${DateTime.now().millisecondsSinceEpoch}';
    final now = DateTime.now();
    
    await _db.insert('guest_logs', {
      'guest_id': guestLogId,
      'guest_name': guestName,
      'guest_company': guestCompany,
      'guest_purpose': purpose,
      'vehicle_plate': vehiclePlate,
      'destination': destination ?? 'Estate Gate',
      'entry_time': action == 'entry' ? now.millisecondsSinceEpoch : null,
      'exit_time': action == 'exit' ? now.millisecondsSinceEpoch : null,
      'status': action == 'entry' ? 'INSIDE' : 'EXITED',
      'gate_position': await _getGatePosition(),
      'created_by': await _getCurrentUserId(),
      'qr_code_data': null, // No QR for manual entry
      'notes': notes != null ? '[MANUAL]: $notes' : '[MANUAL]',
      'sync_status': 'PENDING',
      'created_at': now.millisecondsSinceEpoch,
      'updated_at': now.millisecondsSinceEpoch,
    });
    
    return guestLogId;
  }
  
  /// Process and upload photos
  Future<List<String>> _processAndUploadPhotos({
    required List<String> photoUrls,
    required String guestLogId,
    required String scanIntent,
    String? tokenId,
  }) async {
    final uploadedIds = <String>[];
    
    for (int i = 0; i < photoUrls.length; i++) {
      try {
        final photoUrl = photoUrls[i];
        final photoType = _determinePhotoType(i, scanIntent);
        
        // Compress photo for upload
        final compressedData = await _photoService.compressPhotoForUpload(
          filePath: photoUrl,
          quality: 85,
          maxWidth: 1920,
          maxHeight: 1080,
          photoType: photoType,
        );
        
        // Store photo locally first
        final photoId = await _storePhotoLocally(
          guestLogId: guestLogId,
          photoType: photoType,
          filePath: photoUrl,
          compressedData: compressedData,
          tokenId: tokenId,
        );
        
        uploadedIds.add(photoId);
        
        // Upload to server if online
        if (_connectivity.isOnline) {
          _uploadPhotoToServer(photoId, tokenId, compressedData);
        }
        
      } catch (e) {
        _logger.e('Failed to process photo ${photoUrls[i]}', error: e);
      }
    }
    
    return uploadedIds;
  }
  
  /// Store photo locally in database
  Future<String> _storePhotoLocally({
    required String guestLogId,
    required String photoType,
    required String filePath,
    required Map<String, dynamic> compressedData,
    String? tokenId,
  }) async {
    final photoId = 'PHOTO-${DateTime.now().millisecondsSinceEpoch}-${guestLogId.split('-').last}';
    final now = DateTime.now();
    
    await _db.insert('gate_check_photos', {
      'photo_id': photoId,
      'gate_check_id': guestLogId,
      'type': photoType,
      'file_path': filePath,
      'file_name': compressedData['originalFileName'] ?? 'photo_$photoId.jpg',
      'file_size': compressedData['compressedSize'],
      'format': compressedData['format'],
      'checksum': compressedData['checksum'],
      'compressed_data': compressedData['base64Data'],
      'compression_ratio': compressedData['compressionRatio'],
      'vehicle_plate': '', // Will be filled from guest log
      'timestamp': now.millisecondsSinceEpoch,
      'sync_status': 'PENDING',
      'token_id': tokenId,
      'created_at': now.millisecondsSinceEpoch,
      'updated_at': now.millisecondsSinceEpoch,
    });
    
    return photoId;
  }
  
  /// Upload photo to server asynchronously
  Future<void> _uploadPhotoToServer(
    String photoId,
    String? tokenId,
    Map<String, dynamic> compressedData,
  ) async {
    try {
      final mutationOptions = GateCheckQueries.uploadPhotoOptions(
        tokenId: tokenId ?? photoId,
        photoData: compressedData['base64Data'],
        photoType: compressedData['metadata']['photoType'],
        fileName: compressedData['originalFileName'],
        compressionQuality: compressedData['quality'],
      );
      
      final result = await _graphqlClient.mutate(mutationOptions);
      
      if (!result.hasException && result.data?['uploadPhoto']?['success'] == true) {
        // Update local photo record as synced
        await _db.update(
          'gate_check_photos',
          {
            'sync_status': 'SYNCED',
            'server_photo_id': result.data!['uploadPhoto']['photoId'],
            'synced_at': DateTime.now().millisecondsSinceEpoch,
          },
          'photo_id = ?',
          [photoId],
        );
        
        _logger.d('Photo uploaded successfully: $photoId');
      }
    } catch (e) {
      _logger.e('Failed to upload photo to server', error: e);
    }
  }
  
  /// Determine photo type based on index and scan intent
  String _determinePhotoType(int index, String scanIntent) {
    if (scanIntent == 'ENTRY') {
      switch (index) {
        case 0: return 'ENTRY_VEHICLE';
        case 1: return 'ENTRY_DRIVER';
        case 2: return 'ENTRY_CARGO';
        default: return 'ENTRY_ADDITIONAL';
      }
    } else {
      switch (index) {
        case 0: return 'EXIT_VEHICLE';
        case 1: return 'EXIT_DRIVER';
        case 2: return 'EXIT_CARGO';
        default: return 'EXIT_ADDITIONAL';
      }
    }
  }
  
  /// Update gate check statistics
  Future<void> _updateGateCheckStatistics(String operation, String? context) async {
    try {
      // Implementation for updating statistics
      // This could update daily/weekly/monthly counters
      _logger.d('Updating statistics: $operation${context != null ? ' ($context)' : ''}');
    } catch (e) {
      _logger.e('Failed to update statistics', error: e);
    }
  }
  
  /// Log failed scan for audit purposes
  Future<void> _logFailedScan(String qrData, String scanIntent, String error) async {
    try {
      await _db.insert('scan_failures', {
        'qr_data_hash': qrData.hashCode.toString(),
        'scan_intent': scanIntent,
        'error_message': error,
        'scanner_device_id': await _deviceService.getDeviceId(),
        'scanned_by': await _getCurrentUserId(),
        'attempted_at': DateTime.now().millisecondsSinceEpoch,
        'created_at': DateTime.now().millisecondsSinceEpoch,
      });
    } catch (e) {
      _logger.e('Failed to log scan failure', error: e);
    }
  }
  
  /// Get current gate position
  Future<String> _getGatePosition() async {
    // Implementation to get gate position from settings or device config
    return 'MAIN_GATE'; // Placeholder
  }
  
  /// Get current user ID
  Future<String> _getCurrentUserId() async {
    // Implementation to get current user from JWT or storage
    return 'satpam_user_id'; // Placeholder
  }
  
  /// Emit gate check event
  void _emitEvent(GateCheckEvent event) {
    if (!_eventController.isClosed) {
      _eventController.add(event);
    }
  }
  
  // Public API getters
  
  /// Stream of gate check events
  Stream<GateCheckEvent> get eventsStream => _eventController.stream;
  
  /// Stream of gate check statistics updates
  Stream<GateCheckStatistics> get statisticsStream => _statsController.stream;
  
  /// Check if service is initialized
  bool get isInitialized => _isInitialized;
  
  /// Check if currently online
  bool get isOnline => _connectivity.isOnline;
  
  /// Check if sync is in progress
  bool get isSyncing => _syncService.isSyncing;
  
  /// Get active QR tokens count
  int get activeQRTokensCount => _qrService.activeTokensCount;
  
  /// Dispose resources
  Future<void> dispose() async {
    try {
      await _qrEventsSubscription?.cancel();
      await _syncProgressSubscription?.cancel();
      await _gateCheckSubscription?.cancel();
      
      if (!_eventController.isClosed) {
        await _eventController.close();
      }
      
      if (!_statsController.isClosed) {
        await _statsController.close();
      }
      
      _isInitialized = false;
      _logger.i('Unified Gate Check Service disposed');
      
    } catch (e) {
      _logger.e('Error disposing Unified Gate Check Service', error: e);
    }
  }
}

// Data models for gate check operations

/// Gate Check QR Result
class GateCheckQRResult {
  final bool success;
  final String? tokenId;
  final String? qrData;
  final String? intent;
  final String? guestLogId;
  final DateTime? expiresAt;
  final bool? offlineCapable;
  final bool? crossDeviceEnabled;
  final String? error;
  
  GateCheckQRResult({
    required this.success,
    this.tokenId,
    this.qrData,
    this.intent,
    this.guestLogId,
    this.expiresAt,
    this.offlineCapable,
    this.crossDeviceEnabled,
    this.error,
  });
}

/// Gate Check Scan Result
class GateCheckScanResult {
  final bool success;
  final String? tokenId;
  final String? guestLogId;
  final String? guestName;
  final String? guestCompany;
  final String? vehiclePlate;
  final String? purpose;
  final String? scanIntent;
  final bool? crossDeviceValidation;
  final List<String>? uploadedPhotoIds;
  final String? scannerLocation;
  final String? error;
  
  GateCheckScanResult({
    required this.success,
    this.tokenId,
    this.guestLogId,
    this.guestName,
    this.guestCompany,
    this.vehiclePlate,
    this.purpose,
    this.scanIntent,
    this.crossDeviceValidation,
    this.uploadedPhotoIds,
    this.scannerLocation,
    this.error,
  });
}

/// Gate Check Manual Result
class GateCheckManualResult {
  final bool success;
  final String? guestLogId;
  final String? guestName;
  final String? guestCompany;
  final String? vehiclePlate;
  final String? action;
  final List<String>? uploadedPhotoIds;
  final String? error;
  
  GateCheckManualResult({
    required this.success,
    this.guestLogId,
    this.guestName,
    this.guestCompany,
    this.vehiclePlate,
    this.action,
    this.uploadedPhotoIds,
    this.error,
  });
}

/// Gate Check Sync Result
class GateCheckSyncResult {
  final bool success;
  final int? recordsSynced;
  final int? conflictsResolved;
  final int? pendingConflicts;
  final int? syncDuration;
  final GateCheckStatistics? statistics;
  final List<String>? errors;
  final String? error;
  
  GateCheckSyncResult({
    required this.success,
    this.recordsSynced,
    this.conflictsResolved,
    this.pendingConflicts,
    this.syncDuration,
    this.statistics,
    this.errors,
    this.error,
  });
}

/// Gate Check Statistics
class GateCheckStatistics {
  final int todayEntries;
  final int todayExits;
  final int vehiclesInside;
  final int pendingSyncCount;
  final int activeQRTokens;
  final DateTime lastUpdated;
  final bool onlineStatus;
  final String syncStatus;
  
  GateCheckStatistics({
    required this.todayEntries,
    required this.todayExits,
    required this.vehiclesInside,
    required this.pendingSyncCount,
    required this.activeQRTokens,
    required this.lastUpdated,
    required this.onlineStatus,
    required this.syncStatus,
  });
  
  factory GateCheckStatistics.empty() => GateCheckStatistics(
    todayEntries: 0,
    todayExits: 0,
    vehiclesInside: 0,
    pendingSyncCount: 0,
    activeQRTokens: 0,
    lastUpdated: DateTime.now(),
    onlineStatus: false,
    syncStatus: 'OFFLINE',
  );
}

/// Gate Check History Item
class GateCheckHistoryItem {
  final String guestLogId;
  final String guestName;
  final String guestCompany;
  final String vehiclePlate;
  final String purpose;
  final DateTime? entryTime;
  final DateTime? exitTime;
  final String status;
  final String? qrToken;
  final List<String> photoIds;
  final String? notes;
  
  GateCheckHistoryItem({
    required this.guestLogId,
    required this.guestName,
    required this.guestCompany,
    required this.vehiclePlate,
    required this.purpose,
    this.entryTime,
    this.exitTime,
    required this.status,
    this.qrToken,
    required this.photoIds,
    this.notes,
  });
  
  factory GateCheckHistoryItem.fromDatabase(
    Map<String, dynamic> guestLog,
    List<Map<String, dynamic>> photos,
  ) {
    return GateCheckHistoryItem(
      guestLogId: guestLog['guest_id'],
      guestName: guestLog['guest_name'],
      guestCompany: guestLog['guest_company'] ?? '',
      vehiclePlate: guestLog['vehicle_plate'],
      purpose: guestLog['guest_purpose'] ?? '',
      entryTime: guestLog['entry_time'] != null 
        ? DateTime.fromMillisecondsSinceEpoch(guestLog['entry_time'])
        : null,
      exitTime: guestLog['exit_time'] != null 
        ? DateTime.fromMillisecondsSinceEpoch(guestLog['exit_time'])
        : null,
      status: guestLog['status'],
      qrToken: guestLog['qr_code_data'],
      photoIds: photos.map((photo) => photo['photo_id'] as String).toList(),
      notes: guestLog['notes'],
    );
  }
}

/// Gate Check Event
class GateCheckEvent {
  final GateCheckEventType type;
  final DateTime timestamp;
  final Map<String, dynamic> data;
  
  GateCheckEvent({
    required this.type,
    required this.timestamp,
    required this.data,
  });
}

/// Gate Check Event Types
enum GateCheckEventType {
  serviceInitialized,
  qrGenerated,
  qrScanned,
  manualEntryCreated,
  photoUploaded,
  syncProgress,
  realtimeUpdate,
  qrEvent,
  statisticsUpdated,
}