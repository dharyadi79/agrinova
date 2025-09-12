import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../data/models/gate_check_models.dart';
import 'qr_scan_result_page.dart';
import '../../../../core/services/pos_settings_service.dart';
import '../../../../core/services/jwt_qr_service.dart';
import '../../../../core/services/cross_device_gate_service.dart';
import '../../../../core/services/jwt_storage_service.dart';
import '../../../../core/database/enhanced_database_service.dart';

class GateCheckScreen extends StatefulWidget {
  const GateCheckScreen({Key? key}) : super(key: key);

  @override
  State<GateCheckScreen> createState() => _GateCheckScreenState();
}

class _GateCheckScreenState extends State<GateCheckScreen> {
  MobileScannerController? _scannerController;
  bool _isScanning = false;
  
  // POS Settings Service is static, no instance needed
  final JWTQRService _qrService = JWTQRService();
  final CrossDeviceGateService _crossDeviceService = CrossDeviceGateService();
  final JWTStorageService _jwtStorage = JWTStorageService();
  final EnhancedDatabaseService _database = EnhancedDatabaseService();
  
  final TextEditingController _licensePlateController = TextEditingController();
  final TextEditingController _driverNameController = TextEditingController();
  final TextEditingController _doNumberController = TextEditingController();
  final TextEditingController _notesController = TextEditingController();
  
  double _estimatedWeight = 0.0;

  // Auto-detected direction from QR token (no manual selection needed)
  GateCheckDirection? _detectedDirection; // Auto-determined from QR token
  String? _lastScannedQRToken; // Store last scanned QR token for phase marking
  
  // Local state management
  bool _isSubmitting = false;
  
  @override
  void initState() {
    super.initState();
    _scannerController = MobileScannerController();
    _initializeServices();
  }
  
  Future<void> _initializeServices() async {
    await _qrService.initialize();
  }

  @override
  void dispose() {
    _scannerController?.dispose();
    _licensePlateController.dispose();
    _driverNameController.dispose();
    _doNumberController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: _buildQRScannerTab(),
    );
  }


  Widget _buildQRScannerTab() {
    return Column(
      children: [
        Expanded(
          flex: 3,
          child: Container(
            margin: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: Colors.grey[300]!),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: _isScanning 
                  ? MobileScanner(
                      controller: _scannerController,
                      onDetect: _onQRDetected,
                    )
                  : _buildScannerPlaceholder(),
            ),
          ),
        ),
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                    children: [
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: _toggleScanning,
                          icon: Icon(_isScanning 
                              ? Icons.stop_circle_outlined 
                              : Icons.qr_code_scanner
                          ),
                          label: Text(
                            _isScanning 
                                ? 'Stop Scanner' 
                                : 'Scan QR Code Tamu',
                            style: TextStyle(
                              fontWeight: FontWeight.w600,
                              fontSize: 14,
                            ),
                            overflow: TextOverflow.ellipsis,
                            maxLines: 1,
                          ),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _isScanning 
                                ? Colors.red[600]
                                : Colors.indigo[600],
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            elevation: _isScanning ? 2 : 4,
                            shadowColor: _isScanning 
                                ? Colors.red.withValues(alpha: 0.3)
                                : Colors.indigo.withValues(alpha: 0.3),
                          ),
                        ),
                      ),
                    ],
                  ),
                const SizedBox(height: 16), // Extra bottom padding
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildScannerPlaceholder() {
    final primaryColor = Colors.indigo;
    final bgColor = Colors.indigo[50];
    
    return Container(
      color: bgColor,
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // Enhanced animated icon with direction indication
            Stack(
              alignment: Alignment.center,
              children: [
                Container(
                  width: 120,
                  height: 120,
                  decoration: BoxDecoration(
                    color: primaryColor.withValues(alpha: 0.1),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: primaryColor.withValues(alpha: 0.3),
                      width: 2,
                    ),
                  ),
                ),
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.qr_code,
                      size: 36,
                      color: primaryColor,
                    ),
                    const SizedBox(height: 4),
                    Icon(
                      Icons.qr_code_scanner,
                      size: 28,
                      color: primaryColor.withValues(alpha: 0.7),
                    ),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 24),
            // Intent-based title
            Text(
              'Scanner QR Code Tamu',
              style: TextStyle(
                color: primaryColor[700],
                fontSize: 20,
                fontWeight: FontWeight.bold,
                letterSpacing: 0.5,
              ),
              textAlign: TextAlign.center,
              overflow: TextOverflow.ellipsis,
              maxLines: 1,
            ),
            const SizedBox(height: 8),
            Text(
              'Tekan tombol di bawah untuk memulai scanning',
              style: TextStyle(
                color: Colors.grey[600],
                fontSize: 14,
                fontWeight: FontWeight.w400,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),
            // Enhanced dual-use QR indicator
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 20),
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    primaryColor.withValues(alpha: 0.1),
                    primaryColor.withValues(alpha: 0.05),
                  ],
                ),
                borderRadius: BorderRadius.circular(25),
                border: Border.all(
                  color: primaryColor.withValues(alpha: 0.3),
                  width: 1.5,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.info_outline,
                    size: 16,
                    color: primaryColor[600],
                  ),
                  const SizedBox(width: 8),
                  Flexible(
                    child: Text(
'QR code akan auto-detect untuk MASUK atau KELUAR',
                      style: TextStyle(
                        color: primaryColor[700],
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            // Direction-specific guidance
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.center_focus_weak,
                    size: 16,
                    color: Colors.grey[600],
                  ),
                  const SizedBox(width: 6),
                  Text(
                    'Arahkan kamera ke QR code tamu',
                    style: TextStyle(
                      color: Colors.grey[600],
                      fontSize: 11,
                      fontStyle: FontStyle.italic,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }


  Widget _buildSubmitButton() {
    final canSubmit = _licensePlateController.text.isNotEmpty &&
        _driverNameController.text.isNotEmpty;

    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: canSubmit && !_isSubmitting ? _submitGateCheck : null,
        icon: _isSubmitting
            ? const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              )
            : const Icon(Icons.check_circle),
        label: Text(_isSubmitting ? 'Menyimpan...' : 'Simpan Gate Check'),
        style: ElevatedButton.styleFrom(
          backgroundColor: Theme.of(context).colorScheme.primary,
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(vertical: 16),
          textStyle: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }

  void _toggleScanning() {
    setState(() {
      _isScanning = !_isScanning;
    });
    
    if (_isScanning) {
      _scannerController?.start();
    } else {
      _scannerController?.stop();
    }
  }

  void _onQRDetected(BarcodeCapture capture) {
    final List<Barcode> barcodes = capture.barcodes;
    if (barcodes.isNotEmpty) {
      final String? qrData = barcodes.first.rawValue;
      if (qrData != null) {
        _processQRData(qrData);
        _toggleScanning(); // Stop scanning after successful detection
      }
    }
  }

  Future<void> _processQRData(String qrData) async {
    try {
      // Show processing indicator
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              ),
              const SizedBox(width: 12),
              Text('Memvalidasi QR Code Tamu...'),
            ],
          ),
          backgroundColor: Colors.indigo.withValues(alpha: 0.8),
          duration: Duration(milliseconds: 500),
        ),
      );
      
      // Add small delay for better UX
      await Future.delayed(Duration(milliseconds: 300));
      
      // Parse QR data to get allowed scan direction
      final parseResult = await _qrService.parseQRData(qrData);
      if (!parseResult.isValid) {
        _showValidationError('QR Code tidak valid: ${parseResult.error}');
        return;
      }
      
      // Extract the allowed scan direction from parsed data
      final guestData = parseResult.data!;
      final allowedScan = guestData['allowed_scan'] as String?;
      
      if (allowedScan == null) {
        _showValidationError('QR Code tidak memiliki informasi scan yang valid');
        return;
      }
      
      // Auto-determine the direction based on allowed scan
      final scanDirection = allowedScan.toUpperCase();
      _detectedDirection = scanDirection == 'ENTRY' ? GateCheckDirection.entry : GateCheckDirection.exit;
      
      // Validate QR token with auto-detected direction
      final validation = await _qrService.validateScanDirection(parseResult.token!, scanDirection);
      
      if (!validation.isValid) {
        _showValidationError(validation.error ?? 'Validasi QR Code gagal');
        return;
      }
      
      // Success - navigate to result page
      final result = await Navigator.of(context).push<Map<String, dynamic>>(
        MaterialPageRoute(
          builder: (context) => QRScanResultPage(
            guestData: guestData,
            scannedToken: parseResult.token!,
            detectedDirection: _detectedDirection!,
          ),
        ),
      );
      
      // Handle the result from the result page
      if (result != null && result['confirmed'] == true) {
        await _handleConfirmedGateCheck(result);
      }
      
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              Icon(Icons.warning_amber, color: Colors.white, size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Error Memproses QR Code',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                    Text(
                      e.toString(),
                      style: TextStyle(fontSize: 12),
                    ),
                  ],
                ),
              ),
            ],
          ),
          backgroundColor: Colors.red[700],
          duration: Duration(seconds: 4),
        ),
      );
    }
  }

  /// Handle confirmed gate check data from result page
  Future<void> _handleConfirmedGateCheck(Map<String, dynamic> result) async {
    try {
      // Extract data from result
      final guestData = result['guestData'] as Map<String, dynamic>;
      final scannedToken = result['scannedToken'] as String;
      final detectedDirection = result['detectedDirection'] as GateCheckDirection;
      final actualWeight = result['actualWeight'] as double? ?? 0.0;
      final notes = result['notes'] as String? ?? '';

      // Store QR token for phase marking later
      _lastScannedQRToken = scannedToken;
      
      // Auto-populate form fields from QR data
      setState(() {
        _licensePlateController.text = guestData['vehicle_plate'] ?? '';
        _driverNameController.text = guestData['name'] ?? '';
        _doNumberController.text = guestData['do_number'] ?? '';
        _estimatedWeight = actualWeight > 0 ? actualWeight : (guestData['estimated_weight'] as num?)?.toDouble() ?? 0.0;
        _notesController.text = notes;
        _detectedDirection = detectedDirection;
      });

      // Process the gate check submission
      await _submitGateCheck();
      
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              Icon(Icons.warning_amber, color: Colors.white, size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Error memproses konfirmasi: ${e.toString()}',
                  style: TextStyle(fontWeight: FontWeight.w500),
                ),
              ),
            ],
          ),
          backgroundColor: Colors.red[700],
          duration: Duration(seconds: 4),
        ),
      );
    }
  }

  /// Helper method to show validation errors
  void _showValidationError(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            Icon(Icons.error_outline, color: Colors.white, size: 20),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                message,
                style: TextStyle(fontWeight: FontWeight.w500),
              ),
            ),
          ],
        ),
        backgroundColor: Colors.red[700],
        duration: Duration(seconds: 4),
      ),
    );
  }

  Future<void> _submitGateCheck() async {
    setState(() {
      _isSubmitting = true;
    });
    
    try {
      // Get current POS number
      final settings = await POSSettingsService.getSettings();
      final posNumber = settings.posNumber;
      if (posNumber.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Nomor POS belum diatur. Silakan atur di pengaturan.'),
            backgroundColor: Colors.orange,
          ),
        );
        return;
      }
      
      // Handle different logic for ENTRY vs EXIT using auto-detected direction
      if (_detectedDirection == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Silakan scan QR code tamu terlebih dahulu'),
            backgroundColor: Colors.orange,
          ),
        );
        return;
      }
      
      if (_detectedDirection == GateCheckDirection.exit) {
        await _processExitGateCheck(posNumber);
      } else {
        await _processEntryGateCheck(posNumber);
      }
      
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Error submit gate check: ${e.toString()}'),
          backgroundColor: Colors.red,
        ),
      );
    } finally {
      setState(() {
        _isSubmitting = false;
      });
    }
  }

  void _resetForm() {
    setState(() {
      _licensePlateController.clear();
      _driverNameController.clear();
      _doNumberController.clear();
      _notesController.clear();
      _estimatedWeight = 0.0;
    });
  }

  Future<void> _processEntryGateCheck(String posNumber) async {
    // Mark QR phase as used
    if (_lastScannedQRToken != null) {
      await _qrService.markPhaseAsUsed(_lastScannedQRToken!, GateCheckDirection.entry.value);
    }

    // Get current logged-in user information
    final currentUsername = await _jwtStorage.getCurrentUsername();
    final currentUserId = await _jwtStorage.getCurrentUserId();

    final now = DateTime.now();
    final guestLogData = {
      'guest_name': _driverNameController.text.trim(),
      'vehicle_plate': _licensePlateController.text.trim(),
      'guest_purpose': 'Business Visit',
      'gate_position': posNumber,
      'driver_name': _driverNameController.text.trim(),
      'created_by': currentUserId ?? 'unknown_user',
      'notes': _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
      'entry_time': now.millisecondsSinceEpoch, // Add required entry_time field
    };

    // Save to database (created_by already contains user ID for audit trail)
    final guestId = await _database.createGuestLog(guestLogData);
    
    // Create GuestLog object for UI feedback
    final guestLog = GuestLog(
      guestId: guestId,
      name: _driverNameController.text.trim(),
      vehiclePlate: _licensePlateController.text.trim(),
      purpose: 'Business Visit',
      cargoType: 'General Cargo',
      gateId: posNumber,
      action: 'entry',
      timestamp: now,
      status: 'valid',
      doNumber: _doNumberController.text.trim(),
      estimatedWeight: _estimatedWeight,
      notes: _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
      createdBy: currentUserId,
      syncStatus: 'PENDING',
    );

    // Show success message
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            Icon(Icons.check_circle, color: Colors.white, size: 24),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Gate Check MASUK Berhasil!',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 14,
                    ),
                    overflow: TextOverflow.ellipsis,
                    maxLines: 1,
                  ),
                  Text(
                    '${guestLog.vehiclePlate} telah masuk area',
                    style: TextStyle(fontSize: 12),
                  ),
                ],
              ),
            ),
          ],
        ),
        backgroundColor: Colors.green[600],
        duration: Duration(seconds: 4),
      ),
    );
    
    _resetForm();
  }

  Future<void> _processExitGateCheck(String posNumber) async {
    final vehiclePlate = _licensePlateController.text.trim();
    
    // Get QR guest data for validation
    final qrValidation = await _qrService.validateToken(_lastScannedQRToken!);
    if (!qrValidation.isValid) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('QR Token tidak valid: ${qrValidation.error}'),
          backgroundColor: Colors.red,
        ),
      );
      return;
    }

    // Validate exit processing with cross-device support
    final validationResult = await _crossDeviceService.validateExitProcessing(
      vehiclePlate: vehiclePlate,
      qrGuestData: qrValidation.data!,
    );

    if (!(validationResult['isValid'] as bool)) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(validationResult['error']),
          backgroundColor: Colors.red,
        ),
      );
      return;
    }

    // Show warning if exists
    if (validationResult['warning'] != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(validationResult['warning']),
          backgroundColor: Colors.orange,
        ),
      );
    }

    // Mark QR phase as used
    await _qrService.markPhaseAsUsed(_lastScannedQRToken!, GateCheckDirection.exit.value);

    // Get current logged-in user information
    final currentUsername = await _jwtStorage.getCurrentUsername();
    final currentUserId = await _jwtStorage.getCurrentUserId();

    // Create exit record using cross-device service
    await _crossDeviceService.createExitRecord(
      vehiclePlate: vehiclePlate,
      driverName: _driverNameController.text.trim(),
      posNumber: posNumber,
      entryReference: validationResult['entryReference'],
      qrGuestData: QRScanData.fromJson(qrValidation.data!),
      actualWeight: _estimatedWeight > 0 ? _estimatedWeight : null,
      notes: _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
      createdBy: currentUserId ?? 'unknown_user',
    );

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            Icon(Icons.check_circle, color: Colors.white, size: 24),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Gate Check KELUAR Berhasil!',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 14,
                    ),
                    overflow: TextOverflow.ellipsis,
                    maxLines: 1,
                  ),
                  Text(
                    '$vehiclePlate telah keluar dari area',
                    style: TextStyle(fontSize: 12),
                  ),
                ],
              ),
            ),
          ],
        ),
        backgroundColor: Colors.green[600],
        duration: Duration(seconds: 4),
      ),
    );

    _resetForm();
  }

}