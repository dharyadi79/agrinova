import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:logger/logger.dart';

import '../../../auth/presentation/blocs/auth_bloc.dart';
import '../../data/models/gate_check_models.dart';
import '../../../../core/services/role_service.dart';
import '../../../../core/services/pos_settings_service.dart';
import '../../../../core/services/jwt_storage_service.dart';
import '../../../../shared/widgets/logout_menu_widget.dart';
import '../utils/form_security_monitor.dart';

// Import refactored components
import 'satpam_dashboard/satpam_dashboard_constants.dart';
import 'satpam_dashboard/satpam_dashboard_widgets.dart';
import 'satpam_dashboard/satpam_dashboard_dialogs.dart';
import 'satpam_dashboard/satpam_dashboard_services.dart';
import 'satpam_dashboard/satpam_dashboard_helpers.dart';

/// Guest Registration Page
/// 
/// Dedicated page for guest registration functionality including:
/// - Guest registration form
/// - QR code generation with intent selection
/// - Photo capture for vehicles
/// - Form validation and submission
class GuestRegistrationPage extends StatefulWidget {
  const GuestRegistrationPage({Key? key}) : super(key: key);

  @override
  State<GuestRegistrationPage> createState() => _GuestRegistrationPageState();
}

class _GuestRegistrationPageState extends State<GuestRegistrationPage> {
  static final Logger _logger = Logger();

  // Service state managed by SatpamDashboardServices
  SatpamDashboardServiceState? _serviceState;
  
  // Form state
  final GateCheckFormData _registrationFormData = GateCheckFormData();
  bool _isRegistrationLoading = false;
  String? _registrationError;
  
  // QR Generation Intent
  String _generationIntent = 'ENTRY'; // Default to ENTRY
  
  // POS settings
  POSSettings? _posSettings;
  String _shiftInfoText = SatpamDashboardConstants.defaultShiftInfo;
  
  // User data
  String? _userName;
  String? _userRole;
  String? _companyName;
  final JWTStorageService _jwtStorage = JWTStorageService();
  
  // Rate limiting for QR generation
  DateTime? _lastQRGenerationTime;
  int _qrGenerationCount = 0;
  static const int _maxQRGenerationsPerMinute = 5;
  static const Duration _qrGenerationCooldown = Duration(seconds: 12); // 12 seconds between requests

  @override
  void initState() {
    super.initState();
    
    // Initialize services and load data asynchronously
    _initializeAndLoadData();
  }

  @override
  void dispose() {
    super.dispose();
  }

  /// Initialize services and load initial data
  Future<void> _initializeAndLoadData() async {
    try {
      setState(() {
        _isRegistrationLoading = true;
        _registrationError = null;
      });

      // Initialize services
      await _initializeServices();
      
      // Load user data and POS settings in parallel
      await Future.wait([
        _loadUserData(),
        _loadPOSSettings(),
      ]);

    } catch (e) {
      _logger.e('Error during initialization', error: e);
      if (mounted) {
        setState(() {
          _registrationError = 'Initialization error: ${e.toString()}';
        });
      }
    } finally {
      if (mounted) {
        setState(() {
          _isRegistrationLoading = false;
        });
      }
    }
  }

  /// Initialize dashboard services
  Future<void> _initializeServices() async {
    try {
      _logger.d('Initializing services...');
      
      final serviceState = await SatpamDashboardServices.initializeServices();
      
      if (mounted) {
        setState(() {
          _serviceState = serviceState;
        });
      }
      
      _logger.i('Services initialized successfully');
    } catch (e) {
      _logger.e('Error initializing services', error: e);
      throw Exception('Failed to initialize services: ${e.toString()}');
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
            _registrationFormData.setPosNumber(settings.posNumber!);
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
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, state) {
        if (state is! AuthAuthenticated) {
          return const Scaffold(
            body: Center(child: Text('Authentication required')),
          );
        }

        return Scaffold(
          appBar: _buildAppBar(state),
          body: _buildBody(),
          backgroundColor: Colors.grey[100],
        );
      },
    );
  }

  /// Build app bar
  AppBar _buildAppBar(AuthAuthenticated state) {
    return AppBar(
      title: const Text(
        'Daftar Tamu Gerbang',
        style: TextStyle(fontWeight: FontWeight.bold),
      ),
      backgroundColor: SatpamDashboardConstants.primaryColor,
      foregroundColor: Colors.white,
      elevation: 0,
      actions: [
        LogoutMenuWidget(
          username: state.user.username,
          role: RoleService.getRoleDisplayName(state.user.role),
        ),
      ],
    );
  }

  /// Build main body
  Widget _buildBody() {
    if (_isRegistrationLoading) {
      return SatpamDashboardHelpers.buildLoadingIndicator('Memuat halaman pendaftaran...');
    }

    if (_registrationError != null) {
      return SatpamDashboardHelpers.buildError(_registrationError!, _initializeAndLoadData);
    }

    return _buildRegistrationForm();
  }

  /// Build registration form
  Widget _buildRegistrationForm() {
    _logger.d('Building registration form with isLoading: $_isRegistrationLoading');
    
    return SatpamDashboardWidgets.buildRegistrationTab(
      onVehiclePlateChanged: _handleVehiclePlateChanged,
      onFormDataChanged: _handleFormDataChanged, // NEW: Complete form data callback
      onCameraPressed: _handleRegistrationPhoto,
      onQRGeneratePressed: _handleQRGeneration,
      isLoading: _isRegistrationLoading,
      errorMessage: _registrationError,
      initialData: _registrationFormData,
      generationIntent: _generationIntent,
      onIntentChanged: _handleIntentChange,
    );
  }

  // Event handlers

  /// Ensure form data synchronization from UI state
  /// This method should be called before any action that depends on form data
  void _ensureFormDataSync() {
    _logger.d('=== Form Data Synchronization Check ===');
    _logger.d('Current registration form data state:');
    _logger.d('- POS Number: "${_registrationFormData.posNumber}"');
    _logger.d('- Driver Name: "${_registrationFormData.driverName}"');
    _logger.d('- Vehicle Plate: "${_registrationFormData.vehiclePlate}"');
    _logger.d('- Vehicle Type: "${_registrationFormData.vehicleType}"');
    _logger.d('- Destination: "${_registrationFormData.destination}"');
    _logger.d('- Load Type: "${_registrationFormData.loadType}"');
    _logger.d('- Load Volume: ${_registrationFormData.loadVolume}');
    _logger.d('- Load Owner: "${_registrationFormData.loadOwner}"');
    _logger.d('- Form Valid: ${_registrationFormData.isValid}');
    _logger.d('=======================================');
    
    // Additional validation - if vehicle plate is still empty, this indicates a sync issue
    if (_registrationFormData.vehiclePlate.isEmpty) {
      _logger.w('SYNC ISSUE DETECTED: Vehicle plate is empty in parent form data');
      _logger.w('This suggests the form widget callback is not working properly');
    }
  }

  /// Handle vehicle plate input change
  void _handleVehiclePlateChanged(String plate) {
    final cleanedPlate = plate.trim().toUpperCase();
    _logger.d('Vehicle plate changed from: "${_registrationFormData.vehiclePlate}" to: "$cleanedPlate"');
    
    // Update form data in real-time with validation
    setState(() {
      _registrationFormData.vehiclePlate = cleanedPlate;
    });
    
    // Log the updated state for debugging
    _logger.d('Form data updated - Vehicle plate now: "${_registrationFormData.vehiclePlate}"');
    
    // Check for existing registrations or validation if needed
  }

  /// NEW: Handle complete form data changes from form widget
  void _handleFormDataChanged(GateCheckFormData formData) {
    _logger.d('=== Complete Form Data Received from Widget ===');
    _logger.d('- POS Number: "${formData.posNumber}"');
    _logger.d('- Driver Name: "${formData.driverName}"');
    _logger.d('- Vehicle Plate: "${formData.vehiclePlate}"');
    _logger.d('- Vehicle Type: "${formData.vehicleType}"');
    _logger.d('- Destination: "${formData.destination}"');
    _logger.d('- Load Type: "${formData.loadType}"');
    _logger.d('- Load Volume: ${formData.loadVolume}');
    _logger.d('- Load Owner: "${formData.loadOwner}"');
    _logger.d('- Form Valid: ${formData.isValid}');
    _logger.d('==============================================');
    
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
    });
    
    _logger.i('Parent form data synchronized successfully');
  }

  /// Handle registration photo capture
  void _handleRegistrationPhoto() async {
    try {
      // Ensure form data is synchronized before validation
      _ensureFormDataSync();
      
      // Debug logging for troubleshooting
      _logger.d('Photo capture initiated. Current vehicle plate: "${_registrationFormData.vehiclePlate}"');
      _logger.d('Vehicle plate length: ${_registrationFormData.vehiclePlate.length}');
      _logger.d('Vehicle plate isEmpty: ${_registrationFormData.vehiclePlate.isEmpty}');
      
      // Check if vehicle plate is available with multiple validation approaches
      String vehiclePlate = _registrationFormData.vehiclePlate.trim();
      
      // Additional logging to understand the issue
      _logger.d('Primary validation - vehiclePlate from form data: "$vehiclePlate"');
      
      // IMPORTANT: The issue might be that the parent's form data is not synchronized
      // with the form widget's internal state. For photo capture, we only need the vehicle plate,
      // so let's be more lenient and just check for vehicle plate specifically.
      
      if (vehiclePlate.isEmpty) {
        // Log detailed information for troubleshooting
        _logger.w('Photo capture blocked: Vehicle plate is empty in parent form data');
        _logger.w('Parent form data object state:');
        final formMap = _registrationFormData.toMap();
        formMap.forEach((key, value) {
          _logger.w('  $key: "$value"');
        });
        
        // Give user a more specific message
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Mohon isi nomor plat kendaraan terlebih dahulu sebelum mengambil foto',
          isError: true,
        );
        return;
      }

      // Additional validation for vehicle plate format
      if (vehiclePlate.length < 3) {
        _logger.w('Photo capture blocked: Vehicle plate too short: "$vehiclePlate"');
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Format plat kendaraan tidak valid. Minimal 3 karakter.',
          isError: true,
        );
        return;
      }

      // Ensure service state is available
      if (_serviceState == null) {
        _logger.e('Photo capture blocked: Service state not available');
        throw Exception('Service tidak tersedia, mohon tunggu inisialisasi selesai');
      }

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
    } catch (e) {
      _logger.e('Photo capture failed', error: e);
      if (mounted) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Error saat mengambil foto: ${e.toString()}',
          isError: true,
        );
      }
    }
  }

  /// Handle QR code generation with rate limiting and security monitoring
  void _handleQRGeneration() async {
    _logger.i('=== QR Generation Handler Called ===');
    try {
      // Ensure form data is synchronized before validation
      _ensureFormDataSync();
      
      // Get current user ID for security monitoring
      final currentUserId = await _jwtStorage.getCurrentUserId() ?? 'anonymous';
      
      // Security monitoring - check submission attempts
      if (!FormSecurityMonitor.monitorSubmissionAttempt(currentUserId, 'guest_registration')) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          SecureErrorMessageUtil.getSafeErrorMessage('RATE_LIMITED'),
          isError: true,
        );
        return;
      }
      
      // Rate limiting check
      if (!_canGenerateQR()) {
        final remainingTime = _getRemainingCooldownTime();
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Tunggu ${remainingTime.inSeconds} detik sebelum membuat QR code lagi',
          isError: true,
        );
        return;
      }
      
      // Debug logging for form data validation
      _logger.d('=== QR Generation Form Validation ===');
      _logger.d('POS Number: "${_registrationFormData.posNumber}" (length: ${_registrationFormData.posNumber.length})');
      _logger.d('Driver Name: "${_registrationFormData.driverName}" (length: ${_registrationFormData.driverName.length})');
      _logger.d('Vehicle Plate: "${_registrationFormData.vehiclePlate}" (length: ${_registrationFormData.vehiclePlate.length}, isEmpty: ${_registrationFormData.vehiclePlate.isEmpty})');
      _logger.d('Vehicle Type: "${_registrationFormData.vehicleType}" (length: ${_registrationFormData.vehicleType.length})');
      _logger.d('Destination: "${_registrationFormData.destination}" (length: ${_registrationFormData.destination.length})');
      _logger.d('Load Type: "${_registrationFormData.loadType}" (length: ${_registrationFormData.loadType.length})');
      _logger.d('Load Volume: ${_registrationFormData.loadVolume}');
      _logger.d('Load Owner: "${_registrationFormData.loadOwner}" (length: ${_registrationFormData.loadOwner.length})');
      _logger.d('Form isValid: ${_registrationFormData.isValid}');
      _logger.d('======================================');
      
      // Security validation - check for injection attempts
      final formFields = {
        'driverName': _registrationFormData.driverName,
        'vehiclePlate': _registrationFormData.vehiclePlate,
        'destination': _registrationFormData.destination,
        'loadOwner': _registrationFormData.loadOwner,
        'vehicleCharacteristics': _registrationFormData.vehicleCharacteristics ?? '',
        'notes': _registrationFormData.notes ?? '',
      };
      
      for (final entry in formFields.entries) {
        if (FormSecurityMonitor.detectInjectionAttempt(entry.value, entry.key)) {
          FormSecurityMonitor.monitorValidationFailure(currentUserId, entry.key, 'INJECTION_ATTEMPT');
          SatpamDashboardHelpers.showSnackBar(
            context,
            SecureErrorMessageUtil.getSafeErrorMessage('INVALID_INPUT', context: entry.key),
            isError: true,
          );
          return;
        }
      }
      
      // Validate form data
      if (!_registrationFormData.isValid) {
        List<String> missingFields = [];
        if (_registrationFormData.posNumber.isEmpty) missingFields.add('Nomor POS');
        if (_registrationFormData.driverName.isEmpty) missingFields.add('Nama Supir');
        if (_registrationFormData.vehiclePlate.isEmpty) missingFields.add('Plat Kendaraan');
        if (_registrationFormData.vehicleType.isEmpty) missingFields.add('Jenis Kendaraan');
        if (_registrationFormData.destination.isEmpty) missingFields.add('Tujuan');
        if (_registrationFormData.loadType.isEmpty) missingFields.add('Jenis Muatan');
        
        // Special validation for "Kosong" load type - volume is not required
        final isEmptyLoad = _registrationFormData.loadType == 'Kosong';
        if (!isEmptyLoad && _registrationFormData.loadVolume <= 0) {
          missingFields.add('Volume Muatan');
        }
        
        if (_registrationFormData.loadOwner.isEmpty) missingFields.add('Pemilik Muatan');
        
        // Monitor validation failure
        FormSecurityMonitor.monitorValidationFailure(currentUserId, 'form_validation', 'INCOMPLETE_FORM');
        
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Data belum lengkap: ${missingFields.join(', ')}',
          isError: true,
        );
        return;
      }

      // Ensure service state is available
      if (_serviceState == null) {
        throw Exception('Service tidak tersedia, mohon tunggu inisialisasi selesai');
      }

      final result = await SatpamDashboardServices.handleQRGeneration(
        context: context,
        formData: _registrationFormData,
        serviceState: _serviceState!,
        generationIntent: _generationIntent,
      );

      if (result != null && mounted) {
        // Record successful QR generation for rate limiting
        _recordQRGeneration();
        
        // Show QR code dialog with print/share options
        SatpamDashboardDialogs.showQRCodeDialog(
          context: context,
          qrData: result['qrData'],
          formData: _registrationFormData,
          generationIntent: _generationIntent, // Pass generation intent
          companyName: _companyName,
        );

        // Show success message with option to create another or view history
        _showRegistrationSuccessDialog(result);

        // Clear form after successful registration
        _clearRegistrationForm();
        
        // Trigger history data refresh by reloading dashboard data if needed
        _scheduleHistoryRefresh();
      }
    } catch (e, stackTrace) {
      _logger.e('QR generation failed', error: e, stackTrace: stackTrace);
      
      if (mounted) {
        // Sanitize error message for security
        final sanitizedError = SecureErrorMessageUtil.sanitizeErrorMessage(e.toString());
        final userFriendlyMessage = _getUserFriendlyErrorMessage(e);
        
        SatpamDashboardHelpers.showSnackBar(
          context,
          userFriendlyMessage,
          isError: true,
        );
      }
    } finally {
      _logger.i('QR generation handler completed');
    }
  }
  
  /// Convert technical errors to user-friendly messages
  String _getUserFriendlyErrorMessage(dynamic error) {
    final errorStr = error.toString().toLowerCase();
    
    if (errorStr.contains('network') || errorStr.contains('connection')) {
      return SecureErrorMessageUtil.getSafeErrorMessage('NETWORK_ERROR');
    } else if (errorStr.contains('timeout')) {
      return SecureErrorMessageUtil.getSafeErrorMessage('TIMEOUT');
    } else if (errorStr.contains('unauthorized') || errorStr.contains('permission')) {
      return SecureErrorMessageUtil.getSafeErrorMessage('UNAUTHORIZED');
    } else if (errorStr.contains('server') || errorStr.contains('500')) {
      return SecureErrorMessageUtil.getSafeErrorMessage('SERVER_ERROR');
    } else {
      return SecureErrorMessageUtil.getSafeErrorMessage('INVALID_INPUT');
    }
  }

  /// Rate limiting helper methods for QR generation
  
  bool _canGenerateQR() {
    final now = DateTime.now();
    
    // Reset counter if more than a minute has passed
    if (_lastQRGenerationTime == null || 
        now.difference(_lastQRGenerationTime!).inMinutes >= 1) {
      _qrGenerationCount = 0;
    }
    
    // Check if under rate limit
    if (_qrGenerationCount >= _maxQRGenerationsPerMinute) {
      return false;
    }
    
    // Check cooldown period
    if (_lastQRGenerationTime != null && 
        now.difference(_lastQRGenerationTime!) < _qrGenerationCooldown) {
      return false;
    }
    
    return true;
  }
  
  void _recordQRGeneration() {
    final now = DateTime.now();
    _lastQRGenerationTime = now;
    _qrGenerationCount++;
    
    _logger.i('QR generation recorded. Count: $_qrGenerationCount/$_maxQRGenerationsPerMinute');
  }
  
  Duration _getRemainingCooldownTime() {
    if (_lastQRGenerationTime == null) return Duration.zero;
    
    final elapsed = DateTime.now().difference(_lastQRGenerationTime!);
    final remaining = _qrGenerationCooldown - elapsed;
    
    return remaining.isNegative ? Duration.zero : remaining;
  }

  /// Handle generation intent change
  void _handleIntentChange(String newIntent) {
    setState(() {
      _generationIntent = newIntent;
    });
    _logger.d('Generation intent changed to: $newIntent');
  }

  /// Clear registration form after successful registration
  void _clearRegistrationForm() {
    setState(() {
      // Reset form data to initial state
      _registrationFormData.clear();
      
      // Keep POS settings if available
      if (_posSettings?.posNumber?.isNotEmpty == true) {
        _registrationFormData.setPosNumber(_posSettings!.posNumber!);
      }
      
      // Reset generation intent to default
      _generationIntent = 'ENTRY';
      
      // Clear any error states
      _registrationError = null;
    });
    
    _logger.i('Registration form cleared successfully');
  }

  /// Navigate back to dashboard and refresh history data
  void _navigateBackAndRefresh() {
    // Pop back to dashboard and pass refresh signal
    Navigator.pop(context, true); // true indicates data was updated
  }

  /// Show success dialog after registration with options
  void _showRegistrationSuccessDialog(Map<String, dynamic> result) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.check_circle, color: Colors.green, size: 32),
            SizedBox(width: 12),
            Expanded(
              child: Text(
                'Registrasi Berhasil!',
                style: TextStyle(
                  color: Colors.green,
                  fontWeight: FontWeight.bold,
                  fontSize: 18,
                ),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.green[50],
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.green[200]!),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Tamu berhasil didaftarkan:',
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      color: Colors.green[800],
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text('• Nama: ${result['guestName'] ?? 'N/A'}'),
                  Text('• Plat: ${result['vehiclePlate'] ?? 'N/A'}'),
                  Text('• Intent: ${result['generationIntent'] ?? 'N/A'}'),
                ],
              ),
            ),
            const SizedBox(height: 16),
            const Text(
              'QR Code telah dibuat dan siap untuk dibagikan atau dicetak. '
              'Data tamu akan muncul di riwayat gate check.',
              style: TextStyle(fontSize: 14),
            ),
          ],
        ),
        actions: [
          TextButton.icon(
            onPressed: () {
              Navigator.pop(context); // Close success dialog
              // Keep staying on registration page for next entry
            },
            icon: const Icon(Icons.add, size: 18),
            label: const Text('Daftar Lagi'),
            style: TextButton.styleFrom(
              foregroundColor: Colors.blue,
            ),
          ),
          ElevatedButton.icon(
            onPressed: () {
              Navigator.pop(context); // Close success dialog
              _navigateBackAndRefresh(); // Go back to dashboard
            },
            icon: const Icon(Icons.history, size: 18),
            label: const Text('Lihat Riwayat'),
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.green,
              foregroundColor: Colors.white,
            ),
          ),
        ],
      ),
    );
  }

  /// Schedule a history refresh for the dashboard (if applicable)
  /// This ensures that when users return to dashboard, they see the updated data
  void _scheduleHistoryRefresh() {
    // This sets a flag that can be checked by parent dashboard for data refresh
    // The actual refresh will happen when user navigates back to the dashboard
    _logger.i('History refresh scheduled after successful guest registration');
    
    // In a real implementation, this could:
    // 1. Use a state management solution to notify the dashboard
    // 2. Use a callback passed from the parent dashboard
    // 3. Use event bus to broadcast the update
    // 4. Store a flag in shared preferences that the dashboard can check
    
    // For now, we rely on the navigation result (true) to signal data update
  }
}