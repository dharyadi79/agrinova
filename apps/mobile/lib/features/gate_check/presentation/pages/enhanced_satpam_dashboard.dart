import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../data/models/gate_check_models.dart';
import '../../../../core/services/role_service.dart';
import '../../../../core/services/pos_settings_service.dart';
import '../../../../core/services/jwt_storage_service.dart';
import '../../../../core/services/jwt_qr_service.dart';
import '../../../../shared/widgets/logout_menu_widget.dart';

// Import refactored components
import 'satpam_dashboard/satpam_dashboard_constants.dart';
import 'satpam_dashboard/satpam_dashboard_widgets.dart';
import 'satpam_dashboard/satpam_dashboard_dialogs.dart';
import 'satpam_dashboard/satpam_dashboard_services.dart';
import 'satpam_dashboard/satpam_dashboard_helpers.dart';

/// Enhanced Satpam Dashboard with Comprehensive Gate Check System
/// 
/// Refactored version with clean architecture and separated concerns:
/// - Main state management and core functionality
/// - UI components separated into widgets file
/// - Dialog components in dialogs file
/// - Service interactions in services file
/// - Constants and utilities in their own files
/// 
/// Features:
/// - Real-time gate activity monitoring
/// - Guest registration with QR code generation
/// - Validation checkpoint with JWT token scanning
/// - Photo documentation for entry/exit
/// - 100% offline functionality with sync indicators
/// - Advanced statistics and reporting
class EnhancedSatpamDashboard extends StatefulWidget {
  const EnhancedSatpamDashboard({Key? key}) : super(key: key);

  @override
  State<EnhancedSatpamDashboard> createState() => _EnhancedSatpamDashboardState();
}

class _EnhancedSatpamDashboardState extends State<EnhancedSatpamDashboard> 
    with TickerProviderStateMixin {
  static final Logger _logger = Logger();

  // Controllers
  late TabController _mainTabController;
  late PageController _dashboardPageController;
  
  // Service state managed by SatpamDashboardServices
  SatpamDashboardServiceState? _serviceState;
  
  // State management
  int _currentTabIndex = SatpamDashboardConstants.dashboardTabIndex;
  bool _isLoading = false;
  bool _isLoadingAction = false;
  String? _errorMessage;
  
  // Data state
  GateCheckStats? _todayStats;
  List<GuestLog> _recentLogs = [];
  List<AccessLog> _recentAccessLogs = [];
  Map<String, dynamic> _repositoryStats = {};
  
  // POS settings
  POSSettings? _posSettings;
  String _shiftInfoText = SatpamDashboardConstants.defaultShiftInfo;
  
  // User data
  String? _userName;
  String? _userRole;
  String? _companyName;
  final JWTStorageService _jwtStorage = JWTStorageService();
  
  // Registration form data
  final GateCheckFormData _registrationFormData = GateCheckFormData();
  String _generationIntent = 'ENTRY'; // Default to ENTRY
  Map<String, dynamic>? _currentFormData;

  @override
  void initState() {
    super.initState();
    
    _mainTabController = TabController(
      length: 4, // Dashboard, Registration, Validation, History tabs
      vsync: this,
    );
    _dashboardPageController = PageController();
    
    // Initialize services and load data asynchronously
    _initializeAndLoadData();
    _setupAutoRefresh();
  }

  /// Initialize services and load data in proper order
  Future<void> _initializeAndLoadData() async {
    try {
      // Initialize services first
      await _initializeServices();
      
      // Then load data and settings in parallel
      await Future.wait([
        _loadDashboardData(),
        _loadPOSSettings(),
        _loadUserData(),
      ]);
    } catch (e) {
      _logger.e('Error during initialization and data loading', error: e);
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = 'Initialization failed: ${e.toString()}';
        });
      }
    }
  }

  @override
  void dispose() {
    _mainTabController.dispose();
    _dashboardPageController.dispose();
    super.dispose();
  }

  /// Initialize services with error recovery
  Future<void> _initializeServices() async {
    try {
      _logger.i('Initializing dashboard services...');
      _serviceState = await SatpamDashboardServices.initializeServices();
      _logger.i('Dashboard services initialized successfully');
    } catch (e) {
      _logger.e('Service initialization failed', error: e);
      // Service state will be in fallback mode if initialization fails
    }
  }

  /// Set up periodic refresh for real-time updates
  void _setupAutoRefresh() {
    Stream.periodic(SatpamDashboardConstants.autoRefreshInterval).listen((_) {
      if (mounted) {
        _loadDashboardData(showLoading: false);
      }
    });
  }

  /// Load dashboard data with loading state management
  Future<void> _loadDashboardData({bool showLoading = true}) async {
    try {
      if (showLoading) {
        setState(() => _isLoading = true);
      }

      // Wait for service initialization if not ready
      if (_serviceState == null) {
        _logger.w('Service state not initialized, waiting...');
        // Wait a bit and try again if service is still initializing
        await Future.delayed(const Duration(milliseconds: 500));
        
        // If still null after delay, create fallback service state
        if (_serviceState == null) {
          _logger.w('Service state still null, creating fallback service state');
          _serviceState = SatpamDashboardServiceState(
            isInitialized: false,
            isOfflineMode: true,
          );
        }
      }

      // Load data through service layer
      final dashboardData = await SatpamDashboardServices.loadDashboardData(
        serviceState: _serviceState!,
        showLoading: showLoading,
      );

      if (mounted) {
        setState(() {
          _todayStats = dashboardData.todayStats;
          _recentLogs = dashboardData.recentLogs;
          _recentAccessLogs = dashboardData.recentAccessLogs;
          _repositoryStats = dashboardData.repositoryStats;
          _isLoading = false;
          _errorMessage = null;
        });
      }
    } catch (e) {
      _logger.e('Error loading dashboard data', error: e);
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = 'Failed to load dashboard data: ${e.toString()}';
        });
      }
    }
  }

  /// Load POS settings and update shift info
  Future<void> _loadPOSSettings() async {
    try {
      _logger.d('Loading POS settings...');
      
      final settings = await POSSettingsService.getSettings();
      final shiftInfo = await POSSettingsService.getFormattedPOSInfo();
      
      if (mounted) {
        setState(() {
          _posSettings = settings;
          _shiftInfoText = shiftInfo;
          
          // Auto-set posNumber from settings to form data
          if (settings.posNumber?.isNotEmpty == true) {
            _registrationFormData.setPosNumber(settings.posNumber);
          }
        });
      }
      
      _logger.i('POS settings loaded: ${settings.posNumber}');
    } catch (e) {
      _logger.e('Error loading POS settings', error: e);
      if (mounted) {
        setState(() {
          _shiftInfoText = 'POS Settings Error';
        });
      }
    }
  }

  /// Load user data from JWT storage
  Future<void> _loadUserData() async {
    try {
      _logger.d('Loading user data from JWT storage...');
      
      final userData = await _jwtStorage.getUserInfo();
      
      if (mounted && userData != null) {
        setState(() {
          _userName = userData.fullName ?? userData.username;
          _userRole = userData.role;
          _companyName = userData.companyName;
        });
        
        _logger.i('User data loaded: $_userName ($_userRole) - Company: $_companyName');
      }
    } catch (e) {
      _logger.e('Error loading user data', error: e);
      // Non-critical error, don't show error state
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, state) {
        if (state is AuthAuthenticated) {
          return Scaffold(
            appBar: _buildAppBar(state),
            body: _buildMainBody(),
            bottomNavigationBar: _buildBottomNavigation(),
          );
        }
        return const Scaffold(body: Center(child: CircularProgressIndicator()));
      },
    );
  }

  /// Build app bar with actions
  PreferredSizeWidget _buildAppBar(AuthAuthenticated state) {
    return AppBar(
      title: const Text('Sistem Pemeriksaan Gerbang Terpadu'),
      backgroundColor: Colors.indigo[600],
      foregroundColor: Colors.white,
      elevation: 0,
      actions: [
        // Sync status indicator
        SatpamDashboardWidgets.buildSyncStatusIndicator(
          repositoryStats: _repositoryStats,
          onSyncPressed: _showSyncDialog,
        ),
        
        // Database validation test
        IconButton(
          icon: const Icon(Icons.verified),
          onPressed: _runDatabaseValidationTest,
          tooltip: 'Validasi Database',
        ),
        
        // POS Settings
        IconButton(
          icon: const Icon(Icons.location_on),
          onPressed: _showPOSSettingsDialog,
          tooltip: 'Pengaturan POS',
        ),
        
        // Advanced Settings
        IconButton(
          icon: const Icon(Icons.settings),
          onPressed: _showAdvancedSettingsDialog,
          tooltip: 'Pengaturan Lanjutan',
        ),
        
        // Offline mode indicator
        if (state.isOfflineMode)
          Container(
            margin: const EdgeInsets.only(right: 8),
            child: Chip(
              label: const Text('Offline', style: TextStyle(fontSize: 12)),
              backgroundColor: Colors.orange[100],
              labelStyle: TextStyle(color: Colors.orange[800]),
            ),
          ),
        
        // Logout menu
        LogoutMenuWidget(
          username: state.user.username,
          role: RoleService.getRoleDisplayName(state.user.role),
        ),
      ],
    );
  }

  /// Build main body with tab view
  Widget _buildMainBody() {
    return TabBarView(
      controller: _mainTabController,
      children: [
        _buildDashboardTab(),
        _buildRegistrationTab(), 
        _buildValidationTab(),
        _buildHistoryTab(),
      ],
    );
  }


  /// Build dashboard tab
  Widget _buildDashboardTab() {
    if (_isLoading) {
      return SatpamDashboardHelpers.buildLoadingIndicator('Memuat data dashboard...');
    }

    if (_errorMessage != null) {
      return SatpamDashboardHelpers.buildError(_errorMessage!, _loadDashboardData);
    }

    return SatpamDashboardWidgets.buildDashboardTab(
      onRefresh: _loadDashboardData,
      welcomeSection: _buildWelcomeSection(),
      statsSection: _buildStatsSection(),
      activitySection: _buildActivitySection(),
    );
  }

  /// Build welcome section
  Widget _buildWelcomeSection() {
    return SatpamDashboardWidgets.buildWelcomeSection(
      context: context,
      shiftInfoCard: SatpamDashboardWidgets.buildShiftInfoCard(
        shiftInfoText: _shiftInfoText,
        currentTime: _getCurrentTime(),
      ),
      isOfflineMode: _isOfflineMode(),
      userName: _userName,
      userRole: _userRole,
      companyName: _companyName,
    );
  }

  /// Build stats section
  Widget _buildStatsSection() {
    return SatpamDashboardWidgets.buildTodayStatsSection(
      context: context,
      todayStats: _todayStats,
    );
  }

  /// Build activity section
  Widget _buildActivitySection() {
    // Convert recent logs to activity data format
    final recentActivities = _convertLogsToActivityData(_recentLogs, _recentAccessLogs);
    
    return SatpamDashboardWidgets.buildRecentActivitySection(
      context: context,
      onViewAll: _navigateToHistoryTab,
      activityList: recentActivities.isEmpty 
        ? const Center(child: Text('Belum ada aktivitas hari ini'))
        : Column(
            children: recentActivities.take(5).map((activity) {
              return Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.grey[50],
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.grey[200]!),
                ),
                child: Row(
                  children: [
                    Icon(
                      activity['action'] == 'entry' ? Icons.login : Icons.logout,
                      color: activity['action'] == 'entry' ? Colors.green : Colors.blue,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(activity['plate'] ?? 'No Plate', 
                               style: const TextStyle(fontWeight: FontWeight.bold)),
                          Text('${activity['driver'] ?? 'Unknown'} • ${activity['time'] ?? ''}'),
                        ],
                      ),
                    ),
                  ],
                ),
              );
            }).toList(),
          ),
    );
  }

  /// Build validation tab
  Widget _buildValidationTab() {
    return SatpamDashboardWidgets.buildValidationTab();
  }

  /// Build registration tab (embedded guest registration)
  Widget _buildRegistrationTab() {
    return SatpamDashboardWidgets.buildRegistrationTab(
      onVehiclePlateChanged: _handleVehiclePlateChanged,
      onFormDataChanged: _handleFormDataChanged, // NEW: Complete form data callback
      onCameraPressed: _handleRegistrationPhoto,
      onQRGeneratePressed: _handleQRGeneration,
      isLoading: _isLoading,
      isLoadingAction: _isLoadingAction, // NEW: Loading state for QR generation
      errorMessage: _errorMessage,
      initialData: _registrationFormData, // Use managed form data
      generationIntent: _generationIntent, // Use managed intent
      onIntentChanged: _handleIntentChange,
    );
  }

  /// Build history tab (embedded gate check history)
  Widget _buildHistoryTab() {
    return SatpamDashboardWidgets.buildHistoryTab(
      context: context,
      historyFilters: _buildHistoryFilters(),
      historyList: _buildHistoryList(),
    );
  }

  /// Build history filters widget
  Widget _buildHistoryFilters() {
    return Card(
      elevation: 2,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          children: [
            Expanded(
              child: Text(
                'Filter: Hari ini',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
            IconButton(
              icon: const Icon(Icons.filter_list),
              onPressed: () {
                // Show filter options
              },
            ),
          ],
        ),
      ),
    );
  }

  /// Build history list widget
  Widget _buildHistoryList() {
    if (_isLoading) {
      return SatpamDashboardHelpers.buildLoadingIndicator('Memuat riwayat...');
    }

    if (_recentLogs.isEmpty) {
      return const Card(
        child: Padding(
          padding: EdgeInsets.all(16),
          child: Center(
            child: Text('Belum ada data riwayat'),
          ),
        ),
      );
    }

    return ListView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: _recentLogs.length,
      itemBuilder: (context, index) {
        final log = _recentLogs[index];
        return Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: log.action == 'entry' ? Colors.green : Colors.orange,
              child: Icon(
                log.action == 'entry' ? Icons.input : Icons.output,
                color: Colors.white,
              ),
            ),
            title: Text(log.name),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Plat: ${log.vehiclePlate}'),
                Text(_formatDateTime(log.timestamp)),
              ],
            ),
            trailing: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: log.status == 'valid' ? Colors.green : Colors.red,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                log.status.toUpperCase(),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  // Helper methods for tabs

  /// Handle vehicle plate input change
  void _handleVehiclePlateChanged(String plate) {
    final cleanedPlate = plate.trim().toUpperCase();
    _logger.d('Vehicle plate changed to: "$cleanedPlate"');
    
    setState(() {
      _registrationFormData.vehiclePlate = cleanedPlate;
    });
  }

  /// Handle complete form data changes from form widget
  void _handleFormDataChanged(GateCheckFormData formData) {
    _logger.d('=== Complete Form Data Received ===');
    _logger.d('Vehicle Plate: "${formData.vehiclePlate}"');
    _logger.d('Driver Name: "${formData.driverName}"');
    _logger.d('Form Valid: ${formData.isValid}');
    _logger.d('===================================');
    
    setState(() {
      // Update complete form data from widget
      _registrationFormData.posNumber = formData.posNumber;
      _registrationFormData.driverName = formData.driverName;
      _registrationFormData.vehiclePlate = formData.vehiclePlate;
      _registrationFormData.vehicleType = formData.vehicleType;
      _registrationFormData.vehicleCharacteristics = formData.vehicleCharacteristics;
      _registrationFormData.destination = formData.destination;
      _registrationFormData.loadType = formData.loadType;
      _registrationFormData.loadVolume = formData.loadVolume;
      _registrationFormData.loadOwner = formData.loadOwner;
      _registrationFormData.estimatedWeight = formData.estimatedWeight;
      _registrationFormData.actualWeight = formData.actualWeight;
      _registrationFormData.doNumber = formData.doNumber;
      _registrationFormData.notes = formData.notes;
      _registrationFormData.photos = formData.photos;
      
      // Also save to _currentFormData for QR generation
      _currentFormData = {
        'posNumber': formData.posNumber,
        'driverName': formData.driverName,
        'vehiclePlate': formData.vehiclePlate,
        'vehicleType': formData.vehicleType,
        'vehicleCharacteristics': formData.vehicleCharacteristics,
        'destination': formData.destination,
        'purpose': formData.destination, // Use destination as purpose
        'cargoType': formData.loadType,
        'cargoQty': formData.loadVolume.toInt(),
        'unit': 'ton', // Default unit
        'cargoOwner': formData.loadOwner,
        'estimatedWeight': formData.estimatedWeight,
        'doNumber': formData.doNumber,
        'notes': formData.notes,
      };
    });
  }

  /// Handle generation intent change
  void _handleIntentChange(String newIntent) {
    setState(() {
      _generationIntent = newIntent;
    });
    _logger.d('Generation intent changed to: $newIntent');
  }

  /// Handle registration photo capture
  void _handleRegistrationPhoto() async {
    try {
      // Check if vehicle plate is available
      final vehiclePlate = _registrationFormData.vehiclePlate.trim();
      
      _logger.d('Photo capture initiated. Vehicle plate: "$vehiclePlate"');
      
      if (vehiclePlate.isEmpty) {
        _logger.w('Photo capture blocked: Vehicle plate is empty');
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Mohon isi nomor plat kendaraan terlebih dahulu sebelum mengambil foto',
          isError: true,
        );
        return;
      }

      if (vehiclePlate.length < 3) {
        _logger.w('Photo capture blocked: Vehicle plate too short');
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Format plat kendaraan tidak valid. Minimal 3 karakter.',
          isError: true,
        );
        return;
      }

      // Use existing service state to handle photo capture
      if (_serviceState != null) {
        _logger.i('Proceeding with photo capture for vehicle: "$vehiclePlate"');
        
        await SatpamDashboardServices.handlePhotoCapture(
          context: context,
          vehiclePlate: vehiclePlate,
          serviceState: _serviceState!,
        );
        
        if (mounted) {
          SatpamDashboardHelpers.showSnackBar(
            context,
            'Foto kendaraan berhasil disimpan',
          );
        }
      } else {
        throw Exception('Service tidak tersedia, mohon tunggu inisialisasi selesai');
      }
    } catch (e) {
      _logger.e('Error during photo capture', error: e);
      if (mounted) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Error saat mengambil foto: ${e.toString()}',
          isError: true,
        );
      }
    }
  }

  /// Handle QR generation
  void _handleQRGeneration() async {
    try {
      _logger.i('QR generation triggered from registration tab');
      
      if (_currentFormData == null || _currentFormData!.isEmpty) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Data form tidak lengkap untuk membuat QR Code',
          isError: true,
        );
        return;
      }

      // Set loading state
      setState(() {
        _isLoadingAction = true;
      });

      // Extract form data
      final vehiclePlate = _currentFormData!['vehiclePlate'] as String? ?? '';
      final driverName = _currentFormData!['driverName'] as String? ?? '';
      final purpose = _currentFormData!['purpose'] as String? ?? 'Tujuan umum';
      final cargoType = _currentFormData!['cargoType'] as String? ?? 'Muatan umum';
      final cargoQty = _currentFormData!['cargoQty'] as int?;
      final unit = _currentFormData!['unit'] as String?;
      final vehicleType = _currentFormData!['vehicleType'] as String? ?? 'Kendaraan';
      final destination = _currentFormData!['destination'] as String?;
      final cargoOwner = _currentFormData!['cargoOwner'] as String?;
      final estimatedWeight = _currentFormData!['estimatedWeight'] as double?;
      final doNumber = _currentFormData!['doNumber'] as String?;
      final notes = _currentFormData!['notes'] as String?;

      // Get current user info for createdBy
      final currentUser = await JWTStorageService().getUserInfo();
      final createdBy = currentUser?.id;

      // Generate unique guest ID
      final guestId = 'guest_${DateTime.now().millisecondsSinceEpoch}';

      // Get generation intent from selected tab (if available) or default to ENTRY
      String generationIntent = 'ENTRY'; // Default intent
      
      // Initialize JWT QR Service
      final jwtQRService = JWTQRService();
      await jwtQRService.initialize();

      // Generate JWT token for guest access
      final jwtToken = await jwtQRService.generateGuestToken(
        guestId: guestId,
        name: driverName,
        vehiclePlate: vehiclePlate,
        purpose: purpose,
        cargoType: cargoType,
        cargoQty: cargoQty,
        unit: unit,
        vehicleType: vehicleType,
        destination: destination,
        cargoOwner: cargoOwner,
        estimatedWeight: estimatedWeight,
        doNumber: doNumber,
        notes: notes,
        generationIntent: generationIntent,
        expiry: const Duration(hours: 24), // 24 hour validity
        createdBy: createdBy,
      );

      // Generate QR data from JWT token
      final qrData = jwtQRService.generateQRData(jwtToken, metadata: {
        'generated_at': DateTime.now().toIso8601String(),
        'vehicle_plate': vehiclePlate,
        'driver_name': driverName,
        'generation_intent': generationIntent,
      });

      _logger.i('QR Code generated successfully for vehicle: $vehiclePlate');
      _logger.d('QR data length: ${qrData.length} characters');

      // Show QR generation dialog with the generated QR data
      if (mounted) {
        await SatpamDashboardDialogs.showQRGenerationDialog(
          context,
          qrData: qrData,
          guestName: driverName,
          vehiclePlate: vehiclePlate,
          purpose: purpose,
          cargoType: cargoType,
          generationIntent: generationIntent,
          metadata: {
            'guest_id': guestId,
            'cargo_qty': cargoQty,
            'unit': unit,
            'vehicle_type': vehicleType,
            'estimated_weight': estimatedWeight,
            'expires_at': DateTime.now().add(const Duration(hours: 24)).toIso8601String(),
          },
        );

        // Show success message
        SatpamDashboardHelpers.showSnackBar(
          context,
          'QR Code berhasil dibuat untuk $driverName ($vehiclePlate)',
          isError: false,
        );

        // Debug: Check stored data
        await _debugCheckStoredTokens();

        // Clear form after successful generation
        _clearRegistrationForm();
      }
    } catch (e) {
      _logger.e('Error during QR generation', error: e);
      if (mounted) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Gagal membuat QR Code: ${e.toString()}',
          isError: true,
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoadingAction = false;
        });
      }
    }
  }

  /// Debug method to check stored tokens in database
  Future<void> _debugCheckStoredTokens() async {
    try {
      _logger.i('🔍 === DEBUG: Checking stored tokens ===');
      
      final jwtQRService = JWTQRService();
      await jwtQRService.initialize();
      
      // Get recent tokens
      final recentTokens = await jwtQRService.getRecentGuestTokens(limit: 5);
      _logger.i('🔍 Recent guest tokens found: ${recentTokens.length}');
      
      for (int i = 0; i < recentTokens.length; i++) {
        final token = recentTokens[i];
        _logger.i('🔍 Token ${i+1}:');
        _logger.i('  - JTI: ${token['jti']}');
        _logger.i('  - Guest ID: ${token['guest_id']}');
        _logger.i('  - Name: ${token['name']}');
        _logger.i('  - Vehicle: ${token['vehicle_plate']}');
        _logger.i('  - Purpose: ${token['purpose']}');
        _logger.i('  - Cargo: ${token['cargo_type']}');
        _logger.i('  - Created: ${DateTime.fromMillisecondsSinceEpoch(token['created_at'] ?? 0)}');
        _logger.i('  - Expires: ${DateTime.fromMillisecondsSinceEpoch(token['expires_at'] ?? 0)}');
        _logger.i('  - Used: ${token['is_used'] == 1 ? 'Yes' : 'No'}');
        _logger.i('  - Sync Status: ${token['sync_status']}');
        _logger.i('  ----');
      }
      
      // Get token stats
      final stats = await jwtQRService.getTokenStats();
      _logger.i('🔍 Token Statistics:');
      _logger.i('  - Total Issued: ${stats['total_issued']}');
      _logger.i('  - Total Used: ${stats['total_used']}');
      _logger.i('  - Total Blacklisted: ${stats['total_blacklisted']}');
      _logger.i('  - Active Tokens: ${stats['active_tokens']}');
      
      _logger.i('🔍 === DEBUG: End token check ===');
    } catch (e) {
      _logger.e('❌ Error checking stored tokens', error: e);
    }
  }

  /// Clear registration form after successful QR generation
  void _clearRegistrationForm() {
    setState(() {
      _currentFormData = null;
      _generationIntent = 'ENTRY'; // Reset to default
    });
    
    // Reset the form data object
    _registrationFormData.clear();
    
    _logger.d('Registration form cleared after QR generation');
  }

  /// Format datetime for display
  String _formatDateTime(DateTime dateTime) {
    return '${dateTime.day}/${dateTime.month}/${dateTime.year} '
           '${dateTime.hour.toString().padLeft(2, '0')}:'
           '${dateTime.minute.toString().padLeft(2, '0')}';
  }

  // Navigation methods (now handled by bottom navigation)

  /// Navigate to history tab via bottom navigation
  void _navigateToHistoryTab() {
    _switchToTab(3); // History is tab index 3
  }

  /// Build bottom navigation
  Widget _buildBottomNavigation() {
    return SatpamDashboardWidgets.buildBottomNavigation(
      currentIndex: _currentTabIndex,
      onTap: _switchToTab,
    );
  }


  // Event handlers and utility methods

  /// Switch to specified tab
  void _switchToTab(int index) {
    setState(() => _currentTabIndex = index);
    _mainTabController.animateTo(index);
  }

  /// Check if app is in offline mode
  bool _isOfflineMode() {
    return context.read<AuthBloc>().state is AuthAuthenticated &&
        (context.read<AuthBloc>().state as AuthAuthenticated).isOfflineMode;
  }

  /// Get current time formatted as HH:MM
  String _getCurrentTime() {
    final now = DateTime.now();
    return '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';
  }

  /// Convert logs to activity data format for recent activity section
  List<Map<String, dynamic>> _convertLogsToActivityData(
    List<GuestLog> guestLogs,
    List<AccessLog> accessLogs,
  ) {
    final activities = <Map<String, dynamic>>[];
    
    // Convert guest logs to activities
    for (final log in guestLogs.take(5)) {
      final logTime = log.timestamp;
      
      // Add activity based on the actual action
      activities.add({
        'plate': log.vehiclePlate,
        'action': log.action.toUpperCase(),
        'time': '${logTime.hour.toString().padLeft(2, '0')}:${logTime.minute.toString().padLeft(2, '0')}',
        'driver': log.name.isNotEmpty ? log.name : 'Guest',
        'duration': null, // Duration would need to be calculated by matching entry/exit pairs
        'is_real': true,
      });
    }
    
    // Sort by time (most recent first)
    activities.sort((a, b) => b['time'].compareTo(a['time']));
    
    return activities.take(5).toList();
  }

  // Dialog handlers

  /// Show sync dialog
  void _showSyncDialog() {
    SatpamDashboardDialogs.showSyncDialog(
      context: context,
      repositoryStats: _repositoryStats,
      onManualSync: _performManualSync,
      onDatabaseHealth: () async {
        // Database health check implementation
        _logger.i('Performing database health check...');
      },
    );
  }

  /// Show POS settings dialog
  void _showPOSSettingsDialog() {
    SatpamDashboardDialogs.showPOSSettingsDialog(context);
  }

  /// Show advanced settings dialog
  void _showAdvancedSettingsDialog() {
    // Advanced settings placeholder
    SatpamDashboardHelpers.showSnackBar(
      context,
      'Pengaturan Lanjutan - Fitur dalam pengembangan',
    );
  }


  /// Run database validation test
  void _runDatabaseValidationTest() async {
    try {
      // Database validation test placeholder
      _logger.i('Running database validation test...');
      
      if (mounted) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Validasi Database - Fitur dalam pengembangan',
        );
      }
    } catch (e) {
      _logger.e('Database validation test failed', error: e);
      if (mounted) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Database validation test failed: ${e.toString()}',
          isError: true,
        );
      }
    }
  }

  /// Perform manual sync
  Future<void> _performManualSync() async {
    try {
      // Ensure service state is available
      if (_serviceState == null) {
        throw Exception('Service tidak tersedia, mohon tunggu inisialisasi selesai');
      }

      await SatpamDashboardServices.performManualSync(
        context: context,
        serviceState: _serviceState!,
        onSyncStart: () {
          if (mounted) {
            setState(() => _isLoading = true);
          }
        },
        onSyncComplete: () {
          if (mounted) {
            setState(() => _isLoading = false);
          }
        },
      );
      await _loadDashboardData(showLoading: false);
    } catch (e) {
      _logger.e('Manual sync failed', error: e);
      if (mounted) {
        setState(() => _isLoading = false);
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Sinkronisasi gagal: ${e.toString()}',
          isError: true,
        );
      }
    }
  }
}