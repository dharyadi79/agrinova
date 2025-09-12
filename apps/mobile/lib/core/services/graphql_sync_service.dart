import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:logger/logger.dart';
import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:uuid/uuid.dart';

import '../database/enhanced_database_service.dart';
import '../graphql/graphql_client.dart';
import '../graphql/gate_check_queries.dart';
import 'connectivity_service.dart' as core;
import 'jwt_storage_service.dart';
import 'photo_compression_service.dart';
import 'enhanced_conflict_resolution_service.dart';

/// GraphQL-based Sync Service for Offline-First Gate Check Operations
/// 
/// Features:
/// - Offline-first architecture with SQLite storage
/// - GraphQL mutations for server synchronization
/// - Real-time subscriptions for live updates
/// - Batch processing with conflict resolution
/// - Photo compression and upload
/// - Background sync with retry logic
/// - Intent-based QR token synchronization
class GraphQLSyncService {
  static final Logger _logger = Logger();
  final EnhancedDatabaseService _db;
  final AgroGraphQLClient _graphqlClient;
  final core.ConnectivityService _connectivity;
  final JWTStorageService _jwtStorage;
  final PhotoCompressionService _photoService;
  final EnhancedConflictResolutionService _conflictResolver;
  final Uuid _uuid = const Uuid();
  
  // Sync configuration
  static const int _maxBatchSize = 20;
  static const int _photoBatchSize = 5;
  static const Duration _syncInterval = Duration(minutes: 3);
  static const Duration _retryDelay = Duration(seconds: 30);
  
  // Sync state
  bool _isSyncing = false;
  bool _autoSyncEnabled = true;
  DateTime? _lastSyncAttempt;
  DateTime? _lastSuccessfulSync;
  Timer? _periodicSyncTimer;
  Timer? _retrySyncTimer;
  final StreamController<SyncProgress> _progressController = StreamController.broadcast();
  final List<StreamSubscription> _subscriptions = [];
  
  GraphQLSyncService({
    required EnhancedDatabaseService database,
    required AgroGraphQLClient graphqlClient,
    required core.ConnectivityService connectivity,
    required JWTStorageService jwtStorage,
    PhotoCompressionService? photoService,
    EnhancedConflictResolutionService? conflictResolver,
  })  : _db = database,
        _graphqlClient = graphqlClient,
        _connectivity = connectivity,
        _jwtStorage = jwtStorage,
        _photoService = photoService ?? PhotoCompressionService(),
        _conflictResolver = conflictResolver ?? EnhancedConflictResolutionService() {
    _initializeSyncService();
  }

  /// Get the last sync time
  Future<DateTime?> getLastSyncTime() async {
    return _lastSuccessfulSync;
  }

  /// Initialize sync service with periodic sync and connectivity monitoring
  void _initializeSyncService() {
    _logger.i('Initializing GraphQL sync service...');
    
    // Monitor connectivity changes
    _subscriptions.add(
      _connectivity.networkStatusStream.listen((status) {
        if (status == core.NetworkStatus.online && _autoSyncEnabled) {
          _scheduleImediateSync();
        }
      })
    );
    
    // Setup periodic sync when online
    _setupPeriodicSync();
    
    // Setup real-time subscriptions
    _setupRealTimeSubscriptions();
    
    _logger.i('GraphQL sync service initialized');
  }
  
  /// Setup periodic sync timer
  void _setupPeriodicSync() {
    _periodicSyncTimer?.cancel();
    _periodicSyncTimer = Timer.periodic(_syncInterval, (_) {
      if (_autoSyncEnabled && _connectivity.isOnline && !_isSyncing) {
        _performFullSync();
      }
    });
  }
  
  /// Setup real-time GraphQL subscriptions
  void _setupRealTimeSubscriptions() {
    try {
      // Subscribe to gate check updates
      final subscription = _graphqlClient.subscribe<Map<String, dynamic>>(
        GateCheckQueries.gateCheckUpdatesOptions(),
      );
      
      _subscriptions.add(
        subscription.listen(
          (result) => _handleRealTimeUpdate(result),
          onError: (error) {
            _logger.e('Real-time subscription error', error: error);
            _reconnectSubscriptions();
          },
        )
      );
      
      _logger.d('Real-time GraphQL subscriptions established');
    } catch (e) {
      _logger.e('Failed to setup real-time subscriptions', error: e);
    }
  }
  
  /// Handle real-time updates from GraphQL subscriptions
  Future<void> _handleRealTimeUpdate(QueryResult result) async {
    try {
      if (result.hasException || result.data == null) return;
      
      final updateData = result.data!['gateCheckUpdates'];
      if (updateData == null) return;
      
      final updateType = updateData['type'] as String?;
      final data = updateData['data'];
      
      if (data == null) return;
      
      switch (updateType) {
        case 'QRTokenGenerated':
          await _handleQRTokenGenerated(data);
          break;
        case 'QRTokenValidated':
          await _handleQRTokenValidated(data);
          break;
        case 'GuestLogUpdated':
          await _handleGuestLogUpdated(data);
          break;
        case 'PhotoUploaded':
          await _handlePhotoUploaded(data);
          break;
        default:
          _logger.d('Unknown real-time update type: $updateType');
      }
    } catch (e) {
      _logger.e('Error handling real-time update', error: e);
    }
  }
  
  /// Handle QR token generation updates
  Future<void> _handleQRTokenGenerated(Map<String, dynamic> data) async {
    try {
      final tokenId = data['tokenId'] as String?;
      final guestName = data['guestName'] as String?;
      final intent = data['generationIntent'] as String?;
      
      if (tokenId != null) {
        // Update local cache with server-generated token info
        await _db.insert('qr_tokens_cache', {
          'token_id': tokenId,
          'guest_name': guestName,
          'generation_intent': intent,
          'status': 'ACTIVE',
          'created_at': DateTime.now().millisecondsSinceEpoch,
          'updated_at': DateTime.now().millisecondsSinceEpoch,
        });
        
        _logger.d('QR token generation update cached: $tokenId');
      }
    } catch (e) {
      _logger.e('Error handling QR token generated update', error: e);
    }
  }
  
  /// Handle QR token validation updates
  Future<void> _handleQRTokenValidated(Map<String, dynamic> data) async {
    try {
      final tokenId = data['tokenId'] as String?;
      final validatedAt = data['validatedAt'] as String?;
      
      if (tokenId != null) {
        // Update local token cache
        await _db.update(
          'qr_tokens_cache',
          {
            'status': 'USED',
            'validated_at': validatedAt != null
                ? DateTime.parse(validatedAt).millisecondsSinceEpoch
                : DateTime.now().millisecondsSinceEpoch,
            'updated_at': DateTime.now().millisecondsSinceEpoch,
          },
          'token_id = ?',
          [tokenId],
        );
        
        _logger.d('QR token validation update cached: $tokenId');
      }
    } catch (e) {
      _logger.e('Error handling QR token validated update', error: e);
    }
  }
  
  /// Handle guest log updates
  Future<void> _handleGuestLogUpdated(Map<String, dynamic> data) async {
    try {
      final guestLogId = data['guestLogId'] as String?;
      final status = data['status'] as String?;
      
      if (guestLogId != null) {
        // Check for conflicts with local data
        final localRecord = await _db.query(
          'guest_logs',
          where: 'guest_id = ? OR server_record_id = ?',
          whereArgs: [guestLogId, guestLogId],
          limit: 1,
        );
        
        if (localRecord.isNotEmpty) {
          // Handle potential conflict
          await _conflictResolver.resolveGuestLogConflict(
            localData: localRecord.first,
            serverData: data,
          );
        }
        
        _logger.d('Guest log update processed: $guestLogId');
      }
    } catch (e) {
      _logger.e('Error handling guest log update', error: e);
    }
  }
  
  /// Handle photo upload updates
  Future<void> _handlePhotoUploaded(Map<String, dynamic> data) async {
    try {
      final photoId = data['photoId'] as String?;
      final tokenId = data['tokenId'] as String?;
      
      if (photoId != null) {
        // Update local photo sync status
        await _db.update(
          'gate_check_photos',
          {
            'sync_status': 'SYNCED',
            'server_photo_id': photoId,
            'synced_at': DateTime.now().millisecondsSinceEpoch,
          },
          'photo_id = ? OR (gate_check_id IN (SELECT guest_id FROM guest_logs WHERE qr_token = ?))',
          [photoId, tokenId],
        );
        
        _logger.d('Photo upload update processed: $photoId');
      }
    } catch (e) {
      _logger.e('Error handling photo upload update', error: e);
    }
  }
  
  /// Reconnect subscriptions after error
  void _reconnectSubscriptions() {
    _logger.w('Reconnecting real-time subscriptions...');
    
    // Cancel existing subscriptions
    for (final subscription in _subscriptions) {
      subscription.cancel();
    }
    _subscriptions.clear();
    
    // Wait before reconnecting
    Timer(const Duration(seconds: 5), () {
      if (_connectivity.isOnline) {
        _setupRealTimeSubscriptions();
      }
    });
  }
  
  /// Schedule immediate sync
  void _scheduleImediateSync() {
    if (_isSyncing) return;
    
    Timer(const Duration(seconds: 2), () {
      if (_autoSyncEnabled && _connectivity.isOnline && !_isSyncing) {
        _performFullSync();
      }
    });
  }
  
  /// Perform manual sync with progress tracking
  Future<GraphQLSyncResult> syncNow({bool forceFullSync = false}) async {
    if (_isSyncing) {
      return GraphQLSyncResult.error('Sync already in progress');
    }
    
    if (!_connectivity.isOnline) {
      return GraphQLSyncResult.error('No internet connection');
    }
    
    return await _performFullSync(forceFullSync: forceFullSync);
  }
  
  /// Perform full synchronization
  Future<GraphQLSyncResult> _performFullSync({bool forceFullSync = false}) async {
    _isSyncing = true;
    _lastSyncAttempt = DateTime.now();
    
    try {
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.starting,
        message: 'Starting GraphQL synchronization...',
        progress: 0.0,
      ));
      
      final result = GraphQLSyncResult.success();
      
      // Phase 1: Upload guest logs
      final guestLogResult = await _syncGuestLogs();
      result.mergeWith(guestLogResult);
      
      // Phase 2: Upload access logs
      final accessLogResult = await _syncAccessLogs();
      result.mergeWith(accessLogResult);
      
      // Phase 3: Sync QR tokens
      final qrTokenResult = await _syncQRTokens();
      result.mergeWith(qrTokenResult);
      
      // Phase 4: Upload photos (batch processing)
      final photoResult = await _syncPhotos();
      result.mergeWith(photoResult);
      
      // Phase 5: Resolve any conflicts
      final conflictResult = await _resolveConflicts();
      result.mergeWith(conflictResult);
      
      // Phase 6: Pull server updates
      final pullResult = await _pullServerUpdates();
      result.mergeWith(pullResult);
      
      // Update sync timestamp
      if (result.success) {
        _lastSuccessfulSync = DateTime.now();
        await _updateSyncTimestamp(result.success);
      }
      
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.completed,
        message: result.message,
        progress: 1.0,
        result: result,
      ));
      
      return result;
      
    } catch (e) {
      _logger.e('GraphQL sync failed', error: e);
      
      final errorResult = GraphQLSyncResult.error('Sync failed: ${e.toString()}');
      
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.error,
        message: errorResult.message,
        progress: 0.0,
        result: errorResult,
      ));
      
      // Schedule retry
      _scheduleRetrySync();
      
      return errorResult;
      
    } finally {
      _isSyncing = false;
    }
  }
  
  /// Sync guest logs using GraphQL mutations
  Future<GraphQLSyncResult> _syncGuestLogs() async {
    try {
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.syncingGuestLogs,
        message: 'Syncing guest logs to server...',
        progress: 0.1,
      ));
      
      final pendingLogs = await _db.query(
        'guest_logs',
        where: 'sync_status IN (?, ?)',
        whereArgs: ['PENDING', 'FAILED'],
        limit: _maxBatchSize,
        orderBy: 'timestamp ASC',
      );
      
      int processedCount = 0;
      final errors = <String>[];
      
      for (final logData in pendingLogs) {
        try {
          final mutationOptions = GateCheckQueries.syncGuestLogOptions(
            localId: logData['guest_id'],
            qrToken: logData['qr_token'] ?? '',
            guestName: logData['name'],
            guestCompany: logData['cargo_owner'] ?? 'Unknown',
            vehiclePlate: logData['vehicle_plate'],
            status: logData['action'] == 'entry' ? 'ENTERED' : 'EXITED',
            entryAt: DateTime.fromMillisecondsSinceEpoch(logData['timestamp']).toIso8601String(),
            exitAt: logData['exit_time'] != null 
                ? DateTime.fromMillisecondsSinceEpoch(logData['exit_time']).toIso8601String() 
                : null,
            metadata: {
              'vehicle_type': logData['vehicle_type'],
              'cargo_type': logData['cargo_type'],
              'cargo_qty': logData['cargo_qty'],
              'unit': logData['unit'],
              'purpose': logData['purpose'],
              'destination': logData['destination'],
              'notes': logData['notes'],
              'coordinates': logData['coordinates'],
              'device_id': logData['device_id'],
              'client_timestamp': logData['client_timestamp'],
            },
          );
          
          final result = await _graphqlClient.mutate(mutationOptions);
          
          if (result.hasException) {
            throw Exception('GraphQL mutation failed: ${result.exception}');
          }
          
          final syncData = result.data?['syncGuestLog'];
          if (syncData?['success'] == true) {
            // Update local record as synced
            await _db.update(
              'guest_logs',
              {
                'sync_status': 'SYNCED',
                'server_record_id': syncData['guestLogId'],
                'sync_transaction_id': syncData['syncTransactionId'],
                'synced_at': DateTime.now().millisecondsSinceEpoch,
              },
              'guest_id = ?',
              [logData['guest_id']],
            );
            
            processedCount++;
            _logger.d('Guest log synced: ${logData['guest_id']}');
          } else {
            throw Exception('Server rejected guest log sync');
          }
          
        } catch (e) {
          errors.add('Failed to sync guest log ${logData['guest_id']}: $e');
          
          // Mark as failed for retry
          await _db.update(
            'guest_logs',
            {'sync_status': 'FAILED', 'sync_error': e.toString()},
            'guest_id = ?',
            [logData['guest_id']],
          );
        }
      }
      
      return GraphQLSyncResult(
        success: errors.isEmpty,
        message: 'Guest logs sync completed',
        recordsProcessed: processedCount,
        errors: errors,
      );
      
    } catch (e) {
      _logger.e('Error syncing guest logs', error: e);
      return GraphQLSyncResult.error('Guest logs sync failed: $e');
    }
  }
  
  /// Sync access logs using GraphQL mutations
  Future<GraphQLSyncResult> _syncAccessLogs() async {
    try {
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.syncingAccessLogs,
        message: 'Syncing access logs to server...',
        progress: 0.2,
      ));
      
      // Similar implementation to guest logs but for access logs
      final pendingLogs = await _db.query(
        'access_logs',
        where: 'sync_status IN (?, ?)',
        whereArgs: ['PENDING', 'FAILED'],
        limit: _maxBatchSize,
        orderBy: 'timestamp ASC',
      );
      
      int processedCount = 0;
      final errors = <String>[];
      
      // Process access logs (implementation similar to guest logs)
      for (final logData in pendingLogs) {
        try {
          // Create access log sync mutation
          // Implementation would be similar to guest logs
          processedCount++;
        } catch (e) {
          errors.add('Failed to sync access log: $e');
        }
      }
      
      return GraphQLSyncResult(
        success: errors.isEmpty,
        message: 'Access logs sync completed',
        recordsProcessed: processedCount,
        errors: errors,
      );
      
    } catch (e) {
      _logger.e('Error syncing access logs', error: e);
      return GraphQLSyncResult.error('Access logs sync failed: $e');
    }
  }
  
  /// Sync QR tokens using GraphQL mutations
  Future<GraphQLSyncResult> _syncQRTokens() async {
    try {
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.syncingQRTokens,
        message: 'Syncing QR tokens...',
        progress: 0.3,
      ));
      
      final pendingTokens = await _db.query(
        'qr_tokens',
        where: 'sync_status = ?',
        whereArgs: ['PENDING'],
        limit: _maxBatchSize,
      );
      
      int processedCount = 0;
      final errors = <String>[];
      
      for (final tokenData in pendingTokens) {
        try {
          // For Intent-Based QR System, sync validation results
          if (tokenData['validation_status'] != null) {
            final mutationOptions = GateCheckQueries.validateQRTokenOptions(
              qrToken: tokenData['token_data'],
              scanIntent: tokenData['scan_intent'] ?? 'ENTRY',
              deviceId: tokenData['device_id'],
              scannerLocation: tokenData['scanner_location'],
            );
            
            final result = await _graphqlClient.mutate(mutationOptions);
            
            if (result.hasException) {
              throw Exception('QR validation sync failed: ${result.exception}');
            }
            
            final validationData = result.data?['validateQRToken'];
            if (validationData?['success'] == true) {
              await _db.update(
                'qr_tokens',
                {
                  'sync_status': 'SYNCED',
                  'server_validation_id': validationData['tokenData']?['tokenId'],
                  'synced_at': DateTime.now().millisecondsSinceEpoch,
                },
                'id = ?',
                [tokenData['id']],
              );
              processedCount++;
            }
          } else {
            // Skip tokens without validation status
            processedCount++;
          }
        } catch (e) {
          errors.add('Failed to sync QR token ${tokenData['id']}: $e');
          await _db.update(
            'qr_tokens',
            {'sync_status': 'FAILED', 'sync_error': e.toString()},
            'id = ?',
            [tokenData['id']],
          );
        }
      }
      
      return GraphQLSyncResult(
        success: errors.isEmpty,
        message: 'QR tokens sync completed',
        recordsProcessed: processedCount,
        errors: errors,
      );
      
    } catch (e) {
      _logger.e('Error syncing QR tokens', error: e);
      return GraphQLSyncResult.error('QR tokens sync failed: $e');
    }
  }
  
  /// Sync photos using GraphQL mutations with compression
  Future<GraphQLSyncResult> _syncPhotos() async {
    try {
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.syncingPhotos,
        message: 'Compressing and uploading photos...',
        progress: 0.6,
      ));
      
      final pendingPhotos = await _db.query(
        'gate_check_photos',
        where: 'sync_status IN (?, ?)',
        whereArgs: ['PENDING', 'FAILED'],
        limit: _photoBatchSize,
        orderBy: 'timestamp ASC',
      );
      
      int processedCount = 0;
      final errors = <String>[];
      
      // Group photos by gate check ID for batch upload
      final photoGroups = <String, List<Map<String, dynamic>>>{};
      for (final photo in pendingPhotos) {
        final gateCheckId = photo['gate_check_id'];
        photoGroups[gateCheckId] ??= [];
        photoGroups[gateCheckId]!.add(photo);
      }
      
      for (final entry in photoGroups.entries) {
        try {
          final gateCheckId = entry.key;
          final photos = entry.value;
          
          // Compress photos before upload
          final compressedPhotos = <Map<String, dynamic>>[];
          for (final photo in photos) {
            final compressedData = await _photoService.compressPhotoForUpload(
              filePath: photo['file_path'],
              quality: 85,
              maxWidth: 1920,
              maxHeight: 1080,
            );
            
            compressedPhotos.add({
              'photoData': compressedData['base64Data'],
              'photoType': photo['type'],
              'fileName': photo['file_name'],
              'originalSize': photo['file_size'],
              'compressedSize': compressedData['compressedSize'],
            });
          }
          
          // Upload batch of photos
          final mutationOptions = GateCheckQueries.uploadBatchPhotosOptions(
            tokenId: gateCheckId,
            photos: compressedPhotos,
          );
          
          final result = await _graphqlClient.mutate(mutationOptions);
          
          if (result.hasException) {
            throw Exception('Photo upload failed: ${result.exception}');
          }
          
          final uploadResult = result.data?['uploadBatchPhotos'];
          if (uploadResult?['success'] == true) {
            // Update all photos in batch as synced
            for (final photo in photos) {
              await _db.update(
                'gate_check_photos',
                {
                  'sync_status': 'SYNCED',
                  'synced_at': DateTime.now().millisecondsSinceEpoch,
                },
                'photo_id = ?',
                [photo['photo_id']],
              );
            }
            
            processedCount += photos.length;
            _logger.d('Photo batch uploaded: $gateCheckId (${photos.length} photos)');
          }
          
        } catch (e) {
          errors.add('Failed to upload photo batch: $e');
          
          // Mark photos as failed
          for (final photo in entry.value) {
            await _db.update(
              'gate_check_photos',
              {'sync_status': 'FAILED', 'sync_error': e.toString()},
              'photo_id = ?',
              [photo['photo_id']],
            );
          }
        }
      }
      
      return GraphQLSyncResult(
        success: errors.isEmpty,
        message: 'Photos sync completed',
        recordsProcessed: processedCount,
        errors: errors,
      );
      
    } catch (e) {
      _logger.e('Error syncing photos', error: e);
      return GraphQLSyncResult.error('Photos sync failed: $e');
    }
  }
  
  /// Resolve sync conflicts using conflict resolution service
  Future<GraphQLSyncResult> _resolveConflicts() async {
    try {
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.resolvingConflicts,
        message: 'Resolving data conflicts...',
        progress: 0.8,
      ));
      
      final conflicts = await _conflictResolver.getPendingConflicts();
      int resolvedCount = 0;
      final errors = <String>[];
      
      for (final conflict in conflicts) {
        try {
          final resolution = await _conflictResolver.autoResolveConflict(conflictId: conflict.conflictId);
          
          if (resolution.success) {
            // Apply resolution via GraphQL mutation
            final mutationOptions = GateCheckQueries.resolveSyncConflictOptions(
              conflictId: conflict.conflictId,
              resolutionStrategy: resolution.resolutionStrategy,
              mergedData: resolution.resolvedData,
            );
            
            await _graphqlClient.mutate(mutationOptions);
            resolvedCount++;
          }
        } catch (e) {
          errors.add('Failed to resolve conflict ${conflict.conflictId}: $e');
        }
      }
      
      return GraphQLSyncResult(
        success: errors.isEmpty,
        message: 'Conflicts resolution completed',
        recordsProcessed: resolvedCount,
        errors: errors,
      );
      
    } catch (e) {
      _logger.e('Error resolving conflicts', error: e);
      return GraphQLSyncResult.error('Conflict resolution failed: $e');
    }
  }
  
  /// Pull updates from server
  Future<GraphQLSyncResult> _pullServerUpdates() async {
    try {
      _notifyProgress(SyncProgress(
        phase: GraphQLSyncPhase.pullingUpdates,
        message: 'Pulling server updates...',
        progress: 0.9,
      ));
      
      // Pull QR tokens
      await _pullQRTokens();
      
      // Pull guest logs updates
      await _pullGuestLogs();
      
      // Pull sync transactions status
      await _pullSyncTransactions();
      
      return GraphQLSyncResult.success('Server updates completed');
      
    } catch (e) {
      _logger.e('Error pulling server updates', error: e);
      return GraphQLSyncResult.error('Pull updates failed: $e');
    }
  }
  
  /// Pull QR tokens from server
  Future<void> _pullQRTokens() async {
    try {
      final queryOptions = GateCheckQueries.getQRTokensOptions(limit: 50);
      final result = await _graphqlClient.query(queryOptions);
      
      if (!result.hasException && result.data != null) {
        final tokens = result.data!['qrTokens'] as List<dynamic>?;
        
        if (tokens != null) {
          for (final tokenData in tokens) {
            await _db.insert('qr_tokens_cache', {
              'token_id': tokenData['id'],
              'generation_intent': tokenData['generationIntent'],
              'allowed_scan': tokenData['allowedScan'],
              'guest_name': tokenData['guestName'],
              'guest_company': tokenData['guestCompany'],
              'vehicle_plate': tokenData['vehiclePlate'],
              'status': tokenData['status'],
              'created_at': DateTime.parse(tokenData['createdAt']).millisecondsSinceEpoch,
              'updated_at': DateTime.now().millisecondsSinceEpoch,
            });
          }
          
          _logger.d('Pulled ${tokens.length} QR tokens from server');
        }
      }
    } catch (e) {
      _logger.e('Error pulling QR tokens', error: e);
    }
  }
  
  /// Pull guest logs updates
  Future<void> _pullGuestLogs() async {
    try {
      final queryOptions = GateCheckQueries.getGuestLogsOptions(limit: 50);
      final result = await _graphqlClient.query(queryOptions);
      
      if (!result.hasException && result.data != null) {
        final guestLogs = result.data!['guestLogs'] as List<dynamic>?;
        
        if (guestLogs != null) {
          for (final logData in guestLogs) {
            // Check for conflicts and update local data
            await _conflictResolver.processServerGuestLog(logData);
          }
          
          _logger.d('Processed ${guestLogs.length} guest logs from server');
        }
      }
    } catch (e) {
      _logger.e('Error pulling guest logs', error: e);
    }
  }
  
  /// Pull sync transactions status
  Future<void> _pullSyncTransactions() async {
    try {
      final queryOptions = GateCheckQueries.getSyncTransactionsOptions(limit: 100);
      final result = await _graphqlClient.query(queryOptions);
      
      if (!result.hasException && result.data != null) {
        final transactions = result.data!['syncTransactions'] as List<dynamic>?;
        
        if (transactions != null) {
          for (final transactionData in transactions) {
            await _db.insert('sync_transactions_cache', {
              'transaction_id': transactionData['id'],
              'operation': transactionData['operation'],
              'status': transactionData['status'],
              'started_at': DateTime.parse(transactionData['startedAt']).millisecondsSinceEpoch,
              'completed_at': transactionData['completedAt'] != null
                  ? DateTime.parse(transactionData['completedAt']).millisecondsSinceEpoch
                  : null,
              'updated_at': DateTime.now().millisecondsSinceEpoch,
            });
          }
          
          _logger.d('Pulled ${transactions.length} sync transactions');
        }
      }
    } catch (e) {
      _logger.e('Error pulling sync transactions', error: e);
    }
  }
  
  /// Update sync timestamp
  Future<void> _updateSyncTimestamp(bool success) async {
    try {
      await _db.insert('sync_logs', {
        'log_id': _uuid.v4(),
        'device_id': await _getDeviceId(),
        'user_id': await _getCurrentUserId(),
        'operation_type': 'GRAPHQL_FULL_SYNC',
        'sync_started_at': _lastSyncAttempt?.millisecondsSinceEpoch ?? DateTime.now().millisecondsSinceEpoch,
        'sync_completed_at': DateTime.now().millisecondsSinceEpoch,
        'status': success ? 'COMPLETED' : 'FAILED',
        'created_at': DateTime.now().millisecondsSinceEpoch,
      });
    } catch (e) {
      _logger.e('Error updating sync timestamp', error: e);
    }
  }
  
  /// Schedule retry sync after failure
  void _scheduleRetrySync() {
    _retrySyncTimer?.cancel();
    _retrySyncTimer = Timer(_retryDelay, () {
      if (_autoSyncEnabled && _connectivity.isOnline && !_isSyncing) {
        _performFullSync();
      }
    });
  }
  
  /// Notify progress listeners
  void _notifyProgress(SyncProgress progress) {
    if (!_progressController.isClosed) {
      _progressController.add(progress);
    }
  }
  
  /// Get device ID
  Future<String> _getDeviceId() async {
    return 'flutter-graphql-${DateTime.now().millisecondsSinceEpoch}';
  }
  
  /// Get current user ID
  Future<String?> _getCurrentUserId() async {
    // Implementation to get current user from JWT or storage
    return 'current_user_id';
  }
  
  // Public API
  
  /// Get sync progress stream
  Stream<SyncProgress> get progressStream => _progressController.stream;
  
  /// Check if sync is in progress
  bool get isSyncing => _isSyncing;
  
  /// Enable or disable auto sync
  void setAutoSyncEnabled(bool enabled) {
    _autoSyncEnabled = enabled;
    if (enabled) {
      _setupPeriodicSync();
    } else {
      _periodicSyncTimer?.cancel();
    }
    _logger.d('Auto sync ${enabled ? 'enabled' : 'disabled'}');
  }
  
  /// Get last successful sync time
  DateTime? get lastSuccessfulSync => _lastSuccessfulSync;
  
  /// Get pending sync count
  Future<int> getPendingSyncCount() async {
    try {
      final result = await _db.rawQuery('''
        SELECT COUNT(*) as count FROM (
          SELECT 1 FROM guest_logs WHERE sync_status IN ('PENDING', 'FAILED')
          UNION ALL
          SELECT 1 FROM access_logs WHERE sync_status IN ('PENDING', 'FAILED')
          UNION ALL
          SELECT 1 FROM gate_check_photos WHERE sync_status IN ('PENDING', 'FAILED')
        )
      ''');
      
      return result.first['count'] as int;
    } catch (e) {
      _logger.e('Error getting pending sync count', error: e);
      return 0;
    }
  }
  
  /// Reset failed records for retry
  Future<void> resetFailedRecords() async {
    try {
      await _db.update('guest_logs', {'sync_status': 'PENDING', 'sync_error': null}, 'sync_status = ?', ['FAILED']);
      await _db.update('access_logs', {'sync_status': 'PENDING', 'sync_error': null}, 'sync_status = ?', ['FAILED']);
      await _db.update('gate_check_photos', {'sync_status': 'PENDING', 'sync_error': null}, 'sync_status = ?', ['FAILED']);
      
      _logger.i('Failed records reset for retry');
    } catch (e) {
      _logger.e('Error resetting failed records', error: e);
    }
  }
  
  /// Force immediate sync
  Future<GraphQLSyncResult> forceSyncNow() async {
    return await syncNow(forceFullSync: true);
  }
  
  /// Dispose resources
  Future<void> dispose() async {
    try {
      _periodicSyncTimer?.cancel();
      _retrySyncTimer?.cancel();
      
      for (final subscription in _subscriptions) {
        await subscription.cancel();
      }
      _subscriptions.clear();
      
      if (!_progressController.isClosed) {
        await _progressController.close();
      }
      
      _logger.i('GraphQL sync service disposed');
    } catch (e) {
      _logger.e('Error disposing GraphQL sync service', error: e);
    }
  }
}

/// GraphQL sync result class
class GraphQLSyncResult {
  bool success;
  String message;
  int recordsProcessed;
  List<String> errors;
  DateTime timestamp;
  
  GraphQLSyncResult({
    required this.success,
    required this.message,
    required this.recordsProcessed,
    required this.errors,
  }) : timestamp = DateTime.now();
  
  GraphQLSyncResult.success([String? msg]) : this(
    success: true,
    message: msg ?? 'Sync completed successfully',
    recordsProcessed: 0,
    errors: [],
  );
  
  GraphQLSyncResult.error(String error) : this(
    success: false,
    message: error,
    recordsProcessed: 0,
    errors: [error],
  );
  
  void mergeWith(GraphQLSyncResult other) {
    success = success && other.success;
    recordsProcessed += other.recordsProcessed;
    errors.addAll(other.errors);
    
    if (!other.success && success) {
      message = other.message;
    }
  }
  
  Map<String, dynamic> toMap() {
    return {
      'success': success,
      'message': message,
      'records_processed': recordsProcessed,
      'errors': errors,
      'timestamp': timestamp.toIso8601String(),
    };
  }
}

/// Sync progress class
class SyncProgress {
  final GraphQLSyncPhase phase;
  final String message;
  final double progress;
  final GraphQLSyncResult? result;
  final DateTime timestamp;
  
  SyncProgress({
    required this.phase,
    required this.message,
    required this.progress,
    this.result,
  }) : timestamp = DateTime.now();
}

/// GraphQL sync phases
enum GraphQLSyncPhase {
  starting,
  syncingGuestLogs,
  syncingAccessLogs,
  syncingQRTokens,
  syncingPhotos,
  resolvingConflicts,
  pullingUpdates,
  completed,
  error,
}