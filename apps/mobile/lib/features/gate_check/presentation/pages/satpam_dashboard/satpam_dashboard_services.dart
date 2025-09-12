import 'package:flutter/material.dart';
import 'package:logger/logger.dart';
import 'package:connectivity_plus/connectivity_plus.dart';

import '../../../../../core/services/graphql_sync_service.dart';
import '../../../../../core/services/role_based_sync_service.dart';
import '../../../../../core/services/jwt_qr_service.dart';
import '../../../../../core/database/enhanced_database_service.dart';
import '../../../../../core/services/connectivity_service.dart';
import '../../../../../core/services/jwt_storage_service.dart';
import '../../../../../core/services/pos_settings_service.dart';
import '../../../../../core/services/gate_check_camera_service.dart';
import '../../../../../core/graphql/graphql_client.dart';
import '../../../data/models/gate_check_models.dart';
import '../../widgets/vehicle_camera_widget.dart';
import 'satpam_dashboard_constants.dart';
import 'satpam_dashboard_helpers.dart';

/// Business logic and service handlers for Satpam Dashboard
class SatpamDashboardServices {
  static final Logger _logger = Logger();

  /// Initialize all required services
  static Future<SatpamDashboardServiceState> initializeServices() async {
    int retryCount = 0;
    const int maxRetries = SatpamDashboardConstants.maxServiceInitRetries;
    const Duration retryDelay = SatpamDashboardConstants.serviceInitRetryDelay;
    
    while (retryCount < maxRetries) {
      try {
        _logger.i('Initializing services (attempt ${retryCount + 1}/$maxRetries)');
        
        // Initialize database service
        final databaseService = EnhancedDatabaseService();
        _logger.d('Database service initialized successfully');
        
        // Initialize connectivity service
        final connectivityService = ConnectivityService(Connectivity());
        _logger.d('Connectivity service initialized successfully');
        
        // Initialize JWT storage service
        final jwtStorageService = JWTStorageService();
        _logger.d('JWT storage service initialized successfully');
        
        // Initialize QR service
        final qrService = JWTQRService();
        await qrService.initialize();
        _logger.d('QR service initialized successfully');
        
        // Initialize role-based sync service
        final roleBasedSyncService = RoleBasedSyncService(
          database: databaseService,
          jwtStorage: jwtStorageService,
        );
        
        // Initialize sync service
        final syncService = GraphQLSyncService(
          database: databaseService,
          graphqlClient: AgroGraphQLClient(
            jwtStorageService: jwtStorageService,
            connectivityService: connectivityService,
          ),
          connectivity: connectivityService,
          jwtStorage: jwtStorageService,
        );
        _logger.d('Sync service initialized successfully');
        
        _logger.i('All services initialized successfully');
        return SatpamDashboardServiceState(
          databaseService: databaseService,
          connectivityService: connectivityService,
          jwtStorageService: jwtStorageService,
          qrService: qrService,
          syncService: syncService,
          isInitialized: true,
        );
        
      } catch (e) {
        retryCount++;
        _logger.w('Service initialization failed (attempt $retryCount/$maxRetries)', error: e);
        
        if (retryCount >= maxRetries) {
          _logger.e('Service initialization failed after $maxRetries attempts - using fallback mode');
          return await _initializeFallbackServices();
        }
        
        await Future.delayed(retryDelay);
      }
    }
    
    return SatpamDashboardServiceState(); // This should never be reached
  }

  /// Initialize fallback services for offline-only operation
  static Future<SatpamDashboardServiceState> _initializeFallbackServices() async {
    try {
      _logger.i('Initializing fallback services for offline-only operation');
      
      final databaseService = EnhancedDatabaseService();
      final connectivityService = ConnectivityService(Connectivity());
      final jwtStorageService = JWTStorageService();
      
      _logger.i('Fallback services initialized - dashboard will operate in offline-only mode');
      return SatpamDashboardServiceState(
        databaseService: databaseService,
        connectivityService: connectivityService,
        jwtStorageService: jwtStorageService,
        isInitialized: true,
        isOfflineMode: true,
      );
    } catch (e) {
      _logger.e('Even fallback service initialization failed', error: e);
      return SatpamDashboardServiceState(isInitialized: false);
    }
  }

  /// Load dashboard data including stats and logs
  static Future<SatpamDashboardData> loadDashboardData({
    required SatpamDashboardServiceState serviceState,
    bool showLoading = true,
  }) async {
    try {
      _logger.i('Loading dashboard data...');
      
      // Load stats
      GateCheckStats? todayStats;
      List<GuestLog> recentLogs = [];
      List<AccessLog> recentAccessLogs = [];
      Map<String, dynamic> repositoryStats = {};
      
      if (serviceState.databaseService != null) {
        // Load real repository stats
        repositoryStats = await _loadRealRepositoryStats(serviceState);
        
        // Load today's stats from database
        todayStats = await _loadTodayStats(serviceState.databaseService!);
        
        // Load recent logs from database
        recentLogs = await _loadRecentGuestLogs(serviceState.databaseService!);
        recentAccessLogs = await _loadRecentAccessLogs(serviceState.databaseService!);
        
        _logger.d('Dashboard data loaded successfully from database');
      } else {
        _logger.w('Database service not available - using mock data');
        _simulateData(todayStats, recentLogs, recentAccessLogs, repositoryStats);
      }
      
      return SatpamDashboardData(
        todayStats: todayStats,
        recentLogs: recentLogs,
        recentAccessLogs: recentAccessLogs,
        repositoryStats: repositoryStats,
      );
      
    } catch (e) {
      _logger.e('Error loading dashboard data', error: e);
      return SatpamDashboardData(
        repositoryStats: {'error_message': e.toString()},
      );
    }
  }

  /// Load real repository statistics
  static Future<Map<String, dynamic>> _loadRealRepositoryStats(
    SatpamDashboardServiceState serviceState,
  ) async {
    final stats = <String, dynamic>{};
    
    try {
      final db = serviceState.databaseService;
      if (db == null) {
        stats['error_message'] = 'Database service not available';
        return stats;
      }
      
      // Service status
      stats['service_status'] = {
        'database_service': serviceState.databaseService != null,
        'sync_service': serviceState.syncService != null,
        'qr_service': serviceState.qrService != null,
        'connectivity_service': serviceState.connectivityService != null,
        'jwt_storage_service': serviceState.jwtStorageService != null,
      };
      
      // Basic counts
      stats['total_guest_logs'] = await _getGuestLogCount(db) ?? 0;
      stats['today_guest_logs'] = await _getTodayGuestLogCount(db) ?? 0;
      stats['total_access_logs'] = await _getAccessLogCount(db) ?? 0;
      stats['pending_sync'] = await _getPendingSyncCount(db) ?? 0;
      
      // Database health
      final dbHealth = await db.getDatabaseHealth();
      stats['database_storage'] = {
        'size_mb': dbHealth['size_mb'] ?? '0.00',
        'health_status': dbHealth['status'] ?? 'unknown',
      };
      
      // Connectivity status
      if (serviceState.connectivityService != null) {
        final isOnline = serviceState.connectivityService!.isOnline;
        stats['is_online'] = isOnline;
      } else {
        stats['is_online'] = false;
      }
      
      // Photo storage info
      stats['photo_storage'] = {
        'total_files': 0, // Would be calculated from actual storage
        'total_size_mb': '0.00',
      };
      
      // Last sync time
      if (serviceState.syncService != null) {
        stats['last_sync'] = await serviceState.syncService!.getLastSyncTime();
      }
      
      stats['is_syncing'] = false; // Would be updated during sync operations
      
    } catch (e) {
      _logger.e('Error loading repository stats', error: e);
      stats['error_message'] = 'Error loading stats: ${e.toString()}';
    }
    
    return stats;
  }

  /// Get guest log count
  static Future<int?> _getGuestLogCount(EnhancedDatabaseService db) async {
    try {
      final result = await db.rawQuery('SELECT COUNT(*) as count FROM guest_logs');
      return result.isNotEmpty ? result.first['count'] as int? : 0;
    } catch (e) {
      _logger.w('Error getting guest log count', error: e);
      return null;
    }
  }

  /// Get today's guest log count
  static Future<int?> _getTodayGuestLogCount(EnhancedDatabaseService db) async {
    try {
      final todayStart = DateTime.now().subtract(const Duration(hours: 24)).millisecondsSinceEpoch;
      final result = await db.rawQuery(
        'SELECT COUNT(*) as count FROM guest_logs WHERE created_at >= ?',
        [todayStart],
      );
      return result.isNotEmpty ? result.first['count'] as int? : 0;
    } catch (e) {
      _logger.w('Error getting today guest log count', error: e);
      return null;
    }
  }

  /// Get access log count
  static Future<int?> _getAccessLogCount(EnhancedDatabaseService db) async {
    try {
      final result = await db.rawQuery('SELECT COUNT(*) as count FROM access_logs');
      return result.isNotEmpty ? result.first['count'] as int? : 0;
    } catch (e) {
      _logger.w('Error getting access log count', error: e);
      return null;
    }
  }

  /// Get pending sync count
  static Future<int?> _getPendingSyncCount(EnhancedDatabaseService db) async {
    try {
      final result = await db.rawQuery(
        'SELECT COUNT(*) as count FROM sync_queue WHERE status = ?',
        ['PENDING'],
      );
      return result.isNotEmpty ? result.first['count'] as int? : 0;
    } catch (e) {
      _logger.w('Error getting pending sync count', error: e);
      return null;
    }
  }

  /// Load today's statistics from database
  static Future<GateCheckStats?> _loadTodayStats(EnhancedDatabaseService db) async {
    try {
      final now = DateTime.now();
      final todayStart = DateTime(now.year, now.month, now.day).millisecondsSinceEpoch;
      final todayEnd = DateTime(now.year, now.month, now.day, 23, 59, 59).millisecondsSinceEpoch;

      // Count vehicles inside (entries without exits)
      final vehiclesInsideQuery = await db.rawQuery('''
        SELECT COUNT(*) as count FROM guest_logs 
        WHERE status = 'INSIDE' AND entry_time >= ? AND entry_time <= ?
      ''', [todayStart, todayEnd]);
      final vehiclesInside = vehiclesInsideQuery.isNotEmpty 
          ? vehiclesInsideQuery.first['count'] as int? ?? 0 
          : 0;

      // Count today's entries
      final todayEntriesQuery = await db.rawQuery('''
        SELECT COUNT(*) as count FROM guest_logs 
        WHERE entry_time >= ? AND entry_time <= ?
      ''', [todayStart, todayEnd]);
      final todayEntries = todayEntriesQuery.isNotEmpty 
          ? todayEntriesQuery.first['count'] as int? ?? 0 
          : 0;

      // Count today's exits
      final todayExitsQuery = await db.rawQuery('''
        SELECT COUNT(*) as count FROM guest_logs 
        WHERE exit_time >= ? AND exit_time <= ? AND exit_time IS NOT NULL
      ''', [todayStart, todayEnd]);
      final todayExits = todayExitsQuery.isNotEmpty 
          ? todayExitsQuery.first['count'] as int? ?? 0 
          : 0;

      // Count access logs for today
      final accessLogsQuery = await db.rawQuery('''
        SELECT COUNT(*) as count FROM access_logs 
        WHERE created_at >= ? AND created_at <= ?
      ''', [todayStart, todayEnd]);
      final accessLogsCount = accessLogsQuery.isNotEmpty 
          ? accessLogsQuery.first['count'] as int? ?? 0 
          : 0;

      // Calculate compliance rate (simplified)
      final complianceRate = todayEntries > 0 
          ? ((todayEntries - (vehiclesInside * 0.1)) / todayEntries * 100).clamp(0.0, 100.0)
          : 100.0;

      return GateCheckStats(
        gateId: 'GATE_001',
        date: DateTime(now.year, now.month, now.day),
        vehiclesInside: vehiclesInside,
        todayEntries: todayEntries,
        todayExits: todayExits,
        pendingExit: vehiclesInside,
        averageLoadTime: 45.0, // Default value
        complianceRate: complianceRate,
        totalWeightIn: 0.0, // Would need weight data from actual implementation
        totalWeightOut: 0.0, // Would need weight data from actual implementation
        violationCount: accessLogsCount > 10 ? (accessLogsCount * 0.05).round() : 0,
        createdAt: now,
        updatedAt: now,
      );
    } catch (e) {
      _logger.e('Error loading today stats from database', error: e);
      return null;
    }
  }

  /// Load recent guest logs from database
  static Future<List<GuestLog>> _loadRecentGuestLogs(EnhancedDatabaseService db) async {
    try {
      final recentLogsQuery = await db.rawQuery('''
        SELECT * FROM guest_logs 
        ORDER BY created_at DESC 
        LIMIT 10
      ''');

      return recentLogsQuery.map((row) {
        return GuestLog.fromDatabase(row);
      }).toList();
    } catch (e) {
      _logger.e('Error loading recent guest logs from database', error: e);
      return [];
    }
  }

  /// Load recent access logs from database
  static Future<List<AccessLog>> _loadRecentAccessLogs(EnhancedDatabaseService db) async {
    try {
      final recentAccessQuery = await db.rawQuery('''
        SELECT * FROM access_logs 
        ORDER BY created_at DESC 
        LIMIT 10
      ''');

      return recentAccessQuery.map((row) {
        return AccessLog.fromDatabase(row);
      }).toList();
    } catch (e) {
      _logger.e('Error loading recent access logs from database', error: e);
      return [];
    }
  }

  /// Load comprehensive history data from database
  static Future<List<Map<String, dynamic>>> loadHistoryData({
    required SatpamDashboardServiceState serviceState,
    String? dateFilter = 'today',
    String? actionFilter = 'all',
    int limit = 50,
  }) async {
    try {
      if (serviceState.databaseService == null) {
        _logger.w('Database service not available for history data');
        return [];
      }

      final db = serviceState.databaseService!;
      final historyItems = <Map<String, dynamic>>[];
      
      // Calculate date range based on filter
      final now = DateTime.now();
      DateTime startDate;
      DateTime endDate = DateTime(now.year, now.month, now.day, 23, 59, 59);
      
      switch (dateFilter) {
        case 'week':
          startDate = now.subtract(const Duration(days: 7));
          break;
        case 'month':
          startDate = DateTime(now.year, now.month, 1);
          break;
        case 'all':
          startDate = DateTime(2020, 1, 1); // Far past date
          break;
        default: // 'today'
          startDate = DateTime(now.year, now.month, now.day);
      }

      final startMillis = startDate.millisecondsSinceEpoch;
      final endMillis = endDate.millisecondsSinceEpoch;

      // Load guest logs from database
      String guestLogQuery = '''
        SELECT * FROM guest_logs 
        WHERE created_at >= ? AND created_at <= ?
      ''';
      
      final guestLogsResult = await db.rawQuery(
        guestLogQuery + ' ORDER BY created_at DESC LIMIT ?',
        [startMillis, endMillis, limit],
      );

      // Convert guest logs to history format
      for (final row in guestLogsResult) {
        final entryTime = row['entry_time'] != null 
            ? DateTime.fromMillisecondsSinceEpoch(row['entry_time'] as int)
            : DateTime.now();
        final exitTime = row['exit_time'] != null 
            ? DateTime.fromMillisecondsSinceEpoch(row['exit_time'] as int)
            : null;

        // Add entry record
        if (actionFilter == 'all' || actionFilter == 'entry') {
          historyItems.add({
            'id': '${row['id']}_entry',
            'vehicle_plate': row['vehicle_plate'] as String? ?? 'N/A',
            'action': 'ENTRY',
            'time': '${entryTime.hour.toString().padLeft(2, '0')}:${entryTime.minute.toString().padLeft(2, '0')}',
            'date': '${entryTime.year}-${entryTime.month.toString().padLeft(2, '0')}-${entryTime.day.toString().padLeft(2, '0')}',
            'driver_name': null,
            'guest_name': row['guest_name'] as String?,
            'purpose': row['guest_purpose'] as String? ?? 'Visit',
            'duration': null,
            'is_real': true,
          });
        }

        // Add exit record if exists
        if (exitTime != null && (actionFilter == 'all' || actionFilter == 'exit')) {
          final duration = exitTime.difference(entryTime);
          final durationText = duration.inHours > 0 
              ? '${duration.inHours}h ${duration.inMinutes % 60}m'
              : '${duration.inMinutes} min';

          historyItems.add({
            'id': '${row['id']}_exit',
            'vehicle_plate': row['vehicle_plate'] as String? ?? 'N/A',
            'action': 'EXIT',
            'time': '${exitTime.hour.toString().padLeft(2, '0')}:${exitTime.minute.toString().padLeft(2, '0')}',
            'date': '${exitTime.year}-${exitTime.month.toString().padLeft(2, '0')}-${exitTime.day.toString().padLeft(2, '0')}',
            'driver_name': null,
            'guest_name': row['guest_name'] as String?,
            'purpose': row['guest_purpose'] as String? ?? 'Visit',
            'duration': durationText,
            'is_real': true,
          });
        }
      }

      // Sort by timestamp (most recent first)
      historyItems.sort((a, b) {
        try {
          final dateTimeA = DateTime.parse('${a['date']} ${a['time']}:00');
          final dateTimeB = DateTime.parse('${b['date']} ${b['time']}:00');
          return dateTimeB.compareTo(dateTimeA);
        } catch (e) {
          return 0;
        }
      });

      _logger.d('Loaded ${historyItems.length} history items from database');
      return historyItems;
      
    } catch (e) {
      _logger.e('Error loading history data from database', error: e);
      return [];
    }
  }

  /// Simulate data for fallback mode
  static void _simulateData(
    GateCheckStats? todayStats,
    List<GuestLog> recentLogs,
    List<AccessLog> recentAccessLogs,
    Map<String, dynamic> repositoryStats,
  ) {
    repositoryStats.addAll({
      'total_guest_logs': 156,
      'today_guest_logs': 23,
      'total_access_logs': 89,
      'pending_sync': 5,
      'is_online': false,
      'database_storage': {
        'size_mb': '2.34',
        'health_status': 'healthy',
      },
      'photo_storage': {
        'total_files': 45,
        'total_size_mb': '12.8',
      },
      'service_status': {
        'database_service': true,
        'sync_service': false,
        'qr_service': false,
        'connectivity_service': true,
        'jwt_storage_service': true,
      },
    });
  }

  /// Perform manual sync operation
  static Future<void> performManualSync({
    required BuildContext context,
    required SatpamDashboardServiceState serviceState,
    required Function() onSyncStart,
    required Function() onSyncComplete,
  }) async {
    try {
      onSyncStart();
      
      // Show loading indicator
      SatpamDashboardHelpers.showSnackBar(
        context,
        'Memulai sinkronisasi manual...',
      );

      // Perform sync
      bool syncSuccess = false;
      String syncErrorMessage = 'Unknown error';
      
      if (serviceState.syncService != null) {
        try {
          final result = await serviceState.syncService!.syncNow(forceFullSync: true);
          syncSuccess = result.success;
          if (!syncSuccess && result.errors.isNotEmpty) {
            syncErrorMessage = result.errors.first;
          }
        } catch (syncError) {
          _logger.e('Sync operation failed with exception', error: syncError);
          syncSuccess = false;
          syncErrorMessage = syncError.toString();
        }
      } else {
        syncSuccess = false;
        syncErrorMessage = 'Sync service not initialized';
        _logger.w('Sync service not available for manual sync');
      }
      
      if (syncSuccess) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Sinkronisasi berhasil',
        );
      } else {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Sinkronisasi gagal: $syncErrorMessage',
          isError: true,
        );
      }

    } catch (e) {
      _logger.e('Error performing manual sync', error: e);
      SatpamDashboardHelpers.showSnackBar(
        context,
        'Error: ${e.toString()}',
        isError: true,
      );
    } finally {
      onSyncComplete();
    }
  }

  /// Load POS settings
  static Future<POSSettings?> loadPOSSettings() async {
    try {
      final settings = await POSSettingsService.getSettings();
      return settings;
    } catch (e) {
      _logger.e('Error loading POS settings', error: e);
      return null;
    }
  }

  /// Handle guest registration
  static Future<void> handleGuestRegistration({
    required BuildContext context,
    required GateCheckFormData formData,
    required SatpamDashboardServiceState serviceState,
    required Function(bool) setLoading,
    required Function(String?) setError,
  }) async {
    try {
      setLoading(true);
      setError(null);

      // Validate form data
      if (formData.guestName == null || formData.guestName!.isEmpty) {
        throw Exception('Nama tamu tidak boleh kosong');
      }
      
      if (formData.vehiclePlate.isEmpty) {
        throw Exception('Nomor plat kendaraan tidak boleh kosong');
      }

      // Save to database (if available)
      if (serviceState.databaseService != null) {
        final now = DateTime.now();
        final guestLogData = {
          'guest_name': formData.guestName!,
          'guest_company': formData.guestCompany ?? '',
          'guest_purpose': formData.purposeOfVisit ?? 'Visit',
          'vehicle_plate': formData.vehiclePlate,
          'gate_position': 'MAIN_GATE', // Default gate position
          'created_by': 'current_user_id', // TODO: Get from current user session
          'status': 'INSIDE',
          'entry_time': now.millisecondsSinceEpoch,
          'created_at': now.millisecondsSinceEpoch,
          'updated_at': now.millisecondsSinceEpoch,
        };
        
        final guestId = await serviceState.databaseService!.createGuestLog(guestLogData);
        _logger.i('Guest registration saved to database: $guestId');
      }

      // Generate QR code (if service available) - default to ENTRY for new guest registration
      if (serviceState.qrService != null) {
        await _generateGuestQRToken(serviceState.qrService!, formData, 'ENTRY');
      }

      SatpamDashboardHelpers.showSnackBar(
        context,
        'Registrasi tamu berhasil',
      );

    } catch (e) {
      _logger.e('Error handling guest registration', error: e);
      setError(e.toString());
      SatpamDashboardHelpers.showSnackBar(
        context,
        'Error: ${e.toString()}',
        isError: true,
      );
    } finally {
      setLoading(false);
    }
  }

  /// Handle photo capture with preview
  static Future<void> handlePhotoCapture({
    required BuildContext context,
    required String? vehiclePlate,
    required SatpamDashboardServiceState serviceState,
  }) async {
    try {
      _logger.i('Capturing photo for vehicle: $vehiclePlate');
      
      if (vehiclePlate?.isEmpty ?? true) {
        throw Exception('Mohon isi nomor plat kendaraan terlebih dahulu sebelum mengambil foto');
      }

      await _showCameraInterface(context, vehiclePlate!, serviceState);

    } catch (e) {
      _logger.e('Error capturing photo', error: e);
      SatpamDashboardHelpers.showSnackBar(
        context,
        'Error mengambil foto: ${e.toString()}',
        isError: true,
      );
    }
  }

  /// Show camera interface with full preview support
  static Future<void> _showCameraInterface(
    BuildContext context,
    String vehiclePlate,
    SatpamDashboardServiceState serviceState,
  ) async {
    try {
      _logger.i('Opening camera interface for vehicle: $vehiclePlate');
      
      // Navigate to full-screen camera widget
      final photo = await Navigator.of(context).push<GateCheckPhoto>(
        MaterialPageRoute(
          builder: (context) => VehicleCameraWidget(
            gateCheckId: 'temp_${DateTime.now().millisecondsSinceEpoch}',
            vehiclePlate: vehiclePlate,
            category: 'GUEST_ENTRY',
            notes: 'Entry photo for guest registration',
            onPhotoTaken: (GateCheckPhoto capturedPhoto) {
              // Photo captured successfully - VehicleCameraWidget handles navigation
              _logger.d('Photo captured in callback: ${capturedPhoto.filePath}');
            },
            onCancel: () {
              // Camera cancelled - VehicleCameraWidget handles navigation
              _logger.d('Camera cancelled by user');
            },
          ),
        ),
      );

      if (photo != null) {
        _logger.i('Photo captured successfully: ${photo.filePath}');
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Foto kendaraan berhasil disimpan: ${vehiclePlate}',
        );
      } else {
        _logger.d('Photo capture cancelled by user');
      }

    } catch (e) {
      _logger.e('Error in camera interface', error: e);
      SatpamDashboardHelpers.showSnackBar(
        context,
        'Error membuka kamera: ${e.toString()}',
        isError: true,
      );
    }
  }


  /// Handle QR code generation with intent selection
  static Future<Map<String, dynamic>?> handleQRGeneration({
    required BuildContext context,
    required GateCheckFormData formData,
    required SatpamDashboardServiceState serviceState,
    required String generationIntent, // NEW: 'ENTRY' or 'EXIT'
  }) async {
    try {
      _logger.i('Generating QR code for guest: ${formData.guestName} with intent: $generationIntent');
      
      // Validate form data
      if (formData.guestName == null || formData.guestName!.isEmpty) {
        throw Exception('Nama tamu tidak boleh kosong');
      }
      
      if (formData.vehiclePlate.isEmpty) {
        throw Exception('Nomor plat kendaraan tidak boleh kosong');
      }
      
      // Save guest data to database first (according to user requirement: generate QR = save data immediately)
      String? guestId;
      if (serviceState.databaseService != null) {
        final now = DateTime.now();
        
        // Determine status based on generation intent
        String status;
        int? entryTime;
        int? exitTime;
        
        if (generationIntent == 'ENTRY') {
          // Generate QR for ENTRY = guest is registering to ENTER (will be INSIDE after scanning)
          status = 'REGISTERED_FOR_ENTRY';  // Pre-entry status
          entryTime = now.millisecondsSinceEpoch;  // Set registration/entry time immediately
          exitTime = null;  // Will be filled when QR is scanned for exit
        } else {
          // Generate QR for EXIT = guest is already INSIDE, registering to EXIT
          status = 'INSIDE';  // Guest is currently inside, will exit when QR is scanned
          entryTime = now.millisecondsSinceEpoch;  // Set entry time as they're already inside
          exitTime = null;  // Will be filled when QR is scanned for exit
        }
        
        final guestLogData = {
          'guest_name': formData.guestName!,
          'guest_company': formData.guestCompany ?? '',
          'guest_purpose': formData.purposeOfVisit ?? 'Visit',
          'vehicle_plate': formData.vehiclePlate,
          'gate_position': 'MAIN_GATE', // Default gate position
          'created_by': await _getUserIdFromJWT() ?? 'system_user',
          'status': status,
          'entry_time': entryTime,
          'exit_time': exitTime,
          'generation_intent': generationIntent, // Track original intent
          'created_at': now.millisecondsSinceEpoch,
          'updated_at': now.millisecondsSinceEpoch,
        };
        
        guestId = await serviceState.databaseService!.createGuestLog(guestLogData);
        _logger.i('Guest data saved to database with ID: $guestId for intent: $generationIntent');
      }
      
      // Generate QR token after saving to database
      if (serviceState.qrService != null) {
        final qrData = await _generateGuestQRToken(serviceState.qrService!, formData, generationIntent);
        
        _logger.i('QR code generated successfully for guest: ${formData.guestName}');
        return {
          'qrData': qrData,
          'guestName': formData.guestName,
          'vehiclePlate': formData.vehiclePlate,
          'guestId': guestId,
          'generationIntent': generationIntent,
        };
      } else {
        _logger.w('QR service not available - cannot generate QR code');
        throw Exception('QR service tidak tersedia');
      }

    } catch (e) {
      _logger.e('Error generating QR code and saving data', error: e);
      SatpamDashboardHelpers.showSnackBar(
        context,
        'Error generating QR code: ${e.toString()}',
        isError: true,
      );
      return null;
    }
  }

  /// Get current time formatted
  static String getCurrentTime() {
    final now = DateTime.now();
    return '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';
  }

  /// Check if in offline mode
  static bool isOfflineMode(SatpamDashboardServiceState serviceState) {
    return serviceState.isOfflineMode || serviceState.connectivityService == null;
  }

  /// Get current user ID directly from JWT storage (no database validation)
  static Future<String?> _getUserIdFromJWT() async {
    try {
      final jwtStorageService = JWTStorageService();
      final currentUserId = await jwtStorageService.getCurrentUserId();
      
      _logger.d('JWT Storage returned user ID: $currentUserId');
      
      if (currentUserId?.isEmpty ?? true) {
        _logger.w('No current user ID found in JWT storage');
        return null;
      }
      
      return currentUserId;
    } catch (e) {
      _logger.w('Error getting user ID from JWT: $e');
      return null;
    }
  }



  /// Generate guest QR token using the correct JWT service method
  static Future<String> _generateGuestQRToken(
    JWTQRService qrService,
    GateCheckFormData formData,
    String generationIntent, // NEW: 'ENTRY' or 'EXIT'
  ) async {
    try {
      // Generate unique guest ID
      final guestId = 'guest_${DateTime.now().millisecondsSinceEpoch}';
      
      // Get current user ID directly from JWT storage (no database validation)
      String? currentUserId = await _getUserIdFromJWT();
      
      if (currentUserId == null) {
        _logger.w('No authenticated user found, using null for QR token creation');
        // QR service can handle null created_by - this is normal for offline-first mobile
      } else {
        _logger.d('Using authenticated user for QR generation: $currentUserId');
      }
      
      // Generate JWT token with form data and intent
      final token = await qrService.generateGuestToken(
        guestId: guestId,
        name: formData.guestName ?? formData.driverName,
        vehiclePlate: formData.vehiclePlate,
        purpose: formData.purposeOfVisit ?? formData.destination,
        cargoType: formData.loadType.isNotEmpty ? formData.loadType : 'GUEST',
        generationIntent: generationIntent, // NEW: Intent-based system
        cargoQty: formData.loadVolume > 0 ? formData.loadVolume.round() : null,
        unit: formData.loadVolume > 0 ? 'Kg' : null,
        vehicleType: formData.vehicleType.isNotEmpty ? formData.vehicleType : null,
        destination: formData.destination.isNotEmpty ? formData.destination : null,
        cargoOwner: formData.guestCompany ?? formData.loadOwner,
        estimatedWeight: formData.estimatedWeight,
        doNumber: formData.doNumber,
        notes: formData.notes,
        createdBy: currentUserId, // Use actual current user ID
      );
      
      // Generate QR data from token
      final qrData = qrService.generateQRData(token);
      
      _logger.d('Generated QR token for guest: ${formData.guestName ?? formData.driverName}');
      return qrData;
    } catch (e) {
      _logger.e('Error generating guest QR token', error: e);
      rethrow;
    }
  }
}

/// Service state container
class SatpamDashboardServiceState {
  final EnhancedDatabaseService? databaseService;
  final ConnectivityService? connectivityService;
  final JWTStorageService? jwtStorageService;
  final JWTQRService? qrService;
  final GraphQLSyncService? syncService;
  final bool isInitialized;
  final bool isOfflineMode;

  SatpamDashboardServiceState({
    this.databaseService,
    this.connectivityService,
    this.jwtStorageService,
    this.qrService,
    this.syncService,
    this.isInitialized = false,
    this.isOfflineMode = false,
  });
}

/// Dashboard data container
class SatpamDashboardData {
  final GateCheckStats? todayStats;
  final List<GuestLog> recentLogs;
  final List<AccessLog> recentAccessLogs;
  final Map<String, dynamic> repositoryStats;

  SatpamDashboardData({
    this.todayStats,
    this.recentLogs = const [],
    this.recentAccessLogs = const [],
    this.repositoryStats = const {},
  });
}