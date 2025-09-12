import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:printing/printing.dart';
// import 'package:pdf/pdf.dart';
// import 'package:pdf/widgets.dart' as pw;
import 'package:share_plus/share_plus.dart';
import 'package:path_provider/path_provider.dart';

import '../../../../../core/services/pos_settings_service.dart';
import '../../../../../core/services/graphql_sync_service.dart';
import '../../../data/models/gate_check_models.dart';
import 'satpam_dashboard_helpers.dart';

/// Collection of dialog widgets for Satpam Dashboard
class SatpamDashboardDialogs {
  
  /// Show QR Generation Dialog with generated QR Code
  static Future<void> showQRGenerationDialog(
    BuildContext context, {
    required String qrData,
    required String guestName,
    required String vehiclePlate,
    required String purpose,
    required String cargoType,
    required String generationIntent,
    Map<String, dynamic>? metadata,
  }) async {
    final GlobalKey qrKey = GlobalKey();
    
    return showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        title: Row(
          children: [
            Icon(
              generationIntent == 'ENTRY' ? Icons.login : Icons.logout,
              color: generationIntent == 'ENTRY' ? Colors.green : Colors.orange,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'QR Code ${generationIntent == 'ENTRY' ? 'Masuk' : 'Keluar'}',
                style: const TextStyle(fontSize: 18),
              ),
            ),
          ],
        ),
        content: SizedBox(
          width: double.maxFinite,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                // Guest Information
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.grey[50],
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: Colors.grey[300]!),
                  ),
                  child: Column(
                    children: [
                      _buildInfoRow('Nama Tamu', guestName),
                      _buildInfoRow('No. Kendaraan', vehiclePlate),
                      _buildInfoRow('Tujuan', purpose),
                      _buildInfoRow('Jenis Muatan', cargoType),
                      _buildInfoRow('Intent', generationIntent),
                      if (metadata?['expires_at'] != null)
                        _buildInfoRow('Berlaku Hingga', 
                          DateTime.parse(metadata!['expires_at']).toString().substring(0, 16)
                        ),
                    ],
                  ),
                ),
                
                const SizedBox(height: 16),
                
                // QR Code
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.grey[300]!, width: 2),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.grey.withOpacity(0.1),
                        spreadRadius: 1,
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: RepaintBoundary(
                    key: qrKey,
                    child: QrImageView(
                      data: qrData,
                      version: QrVersions.auto,
                      size: 250.0,
                      errorCorrectionLevel: QrErrorCorrectLevel.M,
                      backgroundColor: Colors.white,
                      foregroundColor: Colors.black,
                    ),
                  ),
                ),
                
                const SizedBox(height: 8),
                Text(
                  'Scan QR Code untuk verifikasi ${generationIntent == 'ENTRY' ? 'keluar' : 'masuk'}',
                  style: TextStyle(
                    fontSize: 12,
                    color: Colors.grey[600],
                    fontStyle: FontStyle.italic,
                  ),
                  textAlign: TextAlign.center,
                ),
                
                const SizedBox(height: 16),
                
                // Action buttons
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    // Share button
                    ElevatedButton.icon(
                      onPressed: () async {
                        try {
                          await _shareQRCodeImage(context, qrKey, guestName, vehiclePlate);
                        } catch (e) {
                          if (context.mounted) {
                            SatpamDashboardHelpers.showSnackBar(
                              context,
                              'Error sharing QR: $e',
                              isError: true,
                            );
                          }
                        }
                      },
                      icon: const Icon(Icons.share, size: 16),
                      label: const Text('Bagikan'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.blue,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      ),
                    ),
                    
                    // Copy data button
                    ElevatedButton.icon(
                      onPressed: () async {
                        await Clipboard.setData(ClipboardData(text: qrData));
                        if (context.mounted) {
                          SatpamDashboardHelpers.showSnackBar(
                            context,
                            'Data QR disalin ke clipboard',
                          );
                        }
                      },
                      icon: const Icon(Icons.copy, size: 16),
                      label: const Text('Salin'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.orange,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Tutup'),
          ),
        ],
      ),
    );
  }

  /// Share QR Code as image (simplified version)
  static Future<void> _shareQRCodeImage(BuildContext context, GlobalKey qrKey, String guestName, String vehiclePlate) async {
    try {
      // Capture QR code as image
      RenderRepaintBoundary boundary = qrKey.currentContext!.findRenderObject() as RenderRepaintBoundary;
      ui.Image image = await boundary.toImage(pixelRatio: 3.0);
      ByteData? byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      Uint8List pngBytes = byteData!.buffer.asUint8List();

      // Save to temporary file
      final directory = await getTemporaryDirectory();
      final file = File('${directory.path}/guest_qr_${DateTime.now().millisecondsSinceEpoch}.png');
      await file.writeAsBytes(pngBytes);

      // Share the file
      await Share.shareXFiles([XFile(file.path)], 
        text: 'QR Code Tamu - $guestName ($vehiclePlate)'
      );

      if (context.mounted) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'QR Code berhasil dibagikan',
        );
      }
    } catch (e) {
      if (context.mounted) {
        SatpamDashboardHelpers.showSnackBar(
          context,
          'Error sharing QR Code: $e',
          isError: true,
        );
      }
    }
  }

  /// Show sync status dialog with comprehensive information
  static void showSyncDialog({
    required BuildContext context,
    required Map<String, dynamic> repositoryStats,
    required Future<void> Function() onManualSync,
    required Future<void> Function() onDatabaseHealth,
  }) {
    showDialog(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          title: const Row(
            children: [
              Icon(Icons.sync, color: Colors.blue),
              SizedBox(width: 8),
              Text('Status Sinkronisasi'),
            ],
          ),
          content: SizedBox(
            width: double.maxFinite,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Service Status Section
                  SatpamDashboardHelpers.buildSectionHeader(
                    'Status Layanan', 
                    Icons.settings_applications, 
                    Colors.blue,
                  ),
                  ..._buildServiceStatusRows(repositoryStats),
                  const SizedBox(height: 16),
                  
                  // Database Statistics Section
                  SatpamDashboardHelpers.buildSectionHeader(
                    'Statistik Database', 
                    Icons.storage, 
                    Colors.green,
                  ),
                  _buildSyncStatusRow(
                    'Total Log Tamu', 
                    '${repositoryStats['total_guest_logs'] ?? 0}',
                    Icons.people, 
                    Colors.blue,
                  ),
                  _buildSyncStatusRow(
                    'Log Hari Ini', 
                    '${repositoryStats['today_guest_logs'] ?? 0}',
                    Icons.today, 
                    Colors.green,
                  ),
                  _buildSyncStatusRow(
                    'Total Log Akses', 
                    '${repositoryStats['total_access_logs'] ?? 0}',
                    Icons.security, 
                    Colors.orange,
                  ),
                  _buildSyncStatusRow(
                    'Ukuran Database', 
                    '${repositoryStats['database_storage']?['size_mb'] ?? '0.00'} MB',
                    Icons.storage, 
                    Colors.indigo,
                  ),
                  _buildSyncStatusRow(
                    'Status Database',
                    '${repositoryStats['database_storage']?['health_status'] ?? 'unknown'}',
                    Icons.health_and_safety,
                    _getHealthStatusColor(repositoryStats['database_storage']?['health_status']),
                  ),
                  const SizedBox(height: 16),
                  
                  // Sync & Storage Section
                  SatpamDashboardHelpers.buildSectionHeader(
                    'Sinkronisasi & Penyimpanan', 
                    Icons.sync, 
                    Colors.purple,
                  ),
                  _buildSyncStatusRow(
                    'Data Pending', 
                    '${repositoryStats['pending_sync'] ?? 0} records',
                    Icons.pending_actions, 
                    Colors.orange,
                  ),
                  _buildSyncStatusRow(
                    'Status Koneksi',
                    repositoryStats['is_online'] == true ? 'Online' : 'Offline',
                    repositoryStats['is_online'] == true ? Icons.wifi : Icons.wifi_off,
                    repositoryStats['is_online'] == true ? Colors.green : Colors.red,
                  ),
                  _buildSyncStatusRow(
                    'Penyimpanan Foto', 
                    '${repositoryStats['photo_storage']?['total_size_mb'] ?? '0'} MB (${repositoryStats['photo_storage']?['total_files'] ?? 0} file)',
                    Icons.photo_library, 
                    Colors.purple,
                  ),
                  if (repositoryStats['last_sync'] != null)
                    _buildSyncStatusRow(
                      'Sync Terakhir',
                      _formatLastSyncTime(repositoryStats['last_sync']),
                      Icons.history, 
                      Colors.grey,
                    ),
                  
                  // Error Information (if any)
                  if (repositoryStats['error_message'] != null) ...[
                    const SizedBox(height: 16),
                    SatpamDashboardHelpers.buildSectionHeader(
                      'Informasi Error', 
                      Icons.error, 
                      Colors.red,
                    ),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.red.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: Colors.red.withOpacity(0.3)),
                      ),
                      child: Text(
                        repositoryStats['error_message'],
                        style: TextStyle(color: Colors.red[700], fontSize: 12),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Tutup'),
            ),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                ElevatedButton.icon(
                  onPressed: () async {
                    Navigator.pop(context);
                    await onDatabaseHealth();
                  },
                  icon: const Icon(Icons.health_and_safety),
                  label: const Text('Diagnostik DB'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.green,
                    foregroundColor: Colors.white,
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton.icon(
                  onPressed: repositoryStats['is_syncing'] == true ? null : () async {
                    Navigator.pop(context);
                    await onManualSync();
                  },
                  icon: repositoryStats['is_syncing'] == true 
                      ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.sync),
                  label: Text(repositoryStats['is_syncing'] == true ? 'Menyinkronkan...' : 'Sinkronkan'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.blue,
                    foregroundColor: Colors.white,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  /// Show POS settings dialog
  static void showPOSSettingsDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => const _POSSettingsDialog(),
    );
  }

  /// Show QR code dialog with actual QR code and print functionality
  static void showQRCodeDialog({
    required BuildContext context,
    required String qrData,
    required GateCheckFormData formData,
    required String generationIntent, // NEW: Generation intent parameter
    String? companyName,
  }) {
    final GlobalKey qrKey = GlobalKey();
    
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.qr_code, color: Colors.blue),
            SizedBox(width: 8),
            Text('QR Code Tamu'),
          ],
        ),
        content: SizedBox(
          width: 320,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Actual QR Code
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    border: Border.all(color: Colors.grey[300]!),
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.grey.withOpacity(0.1),
                        spreadRadius: 1,
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: RepaintBoundary(
                    key: qrKey,
                    child: QrImageView(
                      data: qrData,
                      version: QrVersions.auto,
                      size: 200.0,
                      backgroundColor: Colors.white,
                      foregroundColor: Colors.black,
                      errorCorrectionLevel: QrErrorCorrectLevel.M,
                      embeddedImage: null, // Could add logo here
                      embeddedImageStyle: const QrEmbeddedImageStyle(
                        size: Size(40, 40),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                
                // QR Code Info
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.blue[50],
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Icon(Icons.info_outline, color: Colors.blue[700], size: 16),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              generationIntent == 'ENTRY' 
                                ? 'QR Code untuk akses tamu - valid untuk KELUAR saja'
                                : 'QR Code untuk akses tamu - valid untuk MASUK saja',
                              style: TextStyle(
                                color: Colors.blue[700],
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Icon(Icons.schedule, color: Colors.blue[600], size: 14),
                          const SizedBox(width: 6),
                          Text(
                            'Berlaku hari ini',
                            style: TextStyle(
                              color: Colors.blue[600],
                              fontSize: 11,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                
                // Guest info card
                Card(
                  elevation: 2,
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Informasi Tamu',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: Colors.grey[800],
                            fontSize: 14,
                          ),
                        ),
                        const SizedBox(height: 8),
                        _buildInfoRow('Nama', formData.guestName ?? formData.driverName ?? 'N/A'),
                        _buildInfoRow('Perusahaan', formData.guestCompany ?? 'N/A'),
                        _buildInfoRow('No. Plat', formData.vehiclePlate ?? 'N/A'),
                        _buildInfoRow('Tujuan', formData.purposeOfVisit ?? formData.destination ?? 'N/A'),
                        _buildInfoRow('Jenis Kendaraan', formData.vehicleType ?? 'N/A'),
                        if (formData.loadType.isNotEmpty)
                          _buildInfoRow('Jenis Muatan', formData.loadType),
                        if (formData.loadVolume > 0)
                          _buildInfoRow('Volume Muatan', '${formData.loadVolume.toStringAsFixed(1)} Kg'),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Tutup'),
          ),
          ElevatedButton.icon(
            onPressed: () => _shareQRCode(context, qrKey, formData),
            icon: const Icon(Icons.share),
            label: const Text('Share'),
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.green,
              foregroundColor: Colors.white,
            ),
          ),
          ElevatedButton.icon(
            onPressed: () => _printQRCode(context, qrData, formData),
            icon: const Icon(Icons.print),
            label: const Text('Cetak'),
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.blue,
              foregroundColor: Colors.white,
            ),
          ),
        ],
      ),
    );
  }

  /// Show vehicle details dialog
  static void showVehicleDetailsDialog({
    required BuildContext context,
    required String vehiclePlate,
  }) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Row(
          children: [
            const Icon(Icons.local_shipping, color: Colors.blue),
            const SizedBox(width: 8),
            Text('Detail Kendaraan $vehiclePlate'),
          ],
        ),
        content: const SizedBox(
          width: double.maxFinite,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('Detail kendaraan akan ditampilkan di sini'),
              // Vehicle details would be loaded and displayed here
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Tutup'),
          ),
        ],
      ),
    );
  }

  /// Show emergency entry dialog
  static void showEmergencyEntryDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.emergency, color: Colors.red),
            SizedBox(width: 8),
            Text('Entry Darurat'),
          ],
        ),
        content: const Text('Fitur entry darurat akan tersedia segera'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              // Handle emergency entry
            },
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('Konfirmasi'),
          ),
        ],
      ),
    );
  }

  /// Show exit processing dialog
  static void showExitProcessingDialog({
    required BuildContext context,
    required String vehiclePlate,
  }) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: Row(
          children: [
            const Icon(Icons.logout, color: Colors.blue),
            const SizedBox(width: 8),
            Text('Proses Keluar $vehiclePlate'),
          ],
        ),
        content: const Text('Fitur proses keluar akan tersedia segera'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              // Handle exit processing
            },
            child: const Text('Proses Keluar'),
          ),
        ],
      ),
    );
  }

  /// Build sync status row
  static Widget _buildSyncStatusRow(String label, String value, IconData icon, Color color) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(6),
            ),
            child: Icon(icon, color: color, size: 16),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              label,
              style: const TextStyle(
                fontWeight: FontWeight.w500,
                fontSize: 14,
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: color.withOpacity(0.3)),
            ),
            child: Text(
              value,
              style: TextStyle(
                color: color,
                fontWeight: FontWeight.w600,
                fontSize: 12,
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Build service status rows
  static List<Widget> _buildServiceStatusRows(Map<String, dynamic> repositoryStats) {
    final serviceStatus = repositoryStats['service_status'] as Map<String, dynamic>? ?? {};
    final services = [
      {'key': 'database_service', 'label': 'Database Service', 'icon': Icons.storage},
      {'key': 'sync_service', 'label': 'Sync Service', 'icon': Icons.sync},
      {'key': 'qr_service', 'label': 'QR Service', 'icon': Icons.qr_code},
      {'key': 'connectivity_service', 'label': 'Connectivity Service', 'icon': Icons.wifi},
      {'key': 'jwt_storage_service', 'label': 'JWT Storage Service', 'icon': Icons.security},
    ];
    
    return services.map((service) {
      final isAvailable = serviceStatus[service['key']] ?? false;
      return _buildSyncStatusRow(
        (service['label'] as String?) ?? 'Unknown Service',
        isAvailable ? 'Available' : 'Unavailable',
        service['icon'] as IconData,
        isAvailable ? Colors.green : Colors.red,
      );
    }).toList();
  }

  /// Get health status color
  static Color _getHealthStatusColor(String? status) {
    switch (status) {
      case 'healthy':
        return Colors.green;
      case 'warning':
        return Colors.orange;
      case 'error':
        return Colors.red;
      case 'unavailable':
        return Colors.grey;
      default:
        return Colors.grey;
    }
  }

  /// Format last sync time
  static String _formatLastSyncTime(String? lastSyncTime) {
    if (lastSyncTime == null) return 'Belum pernah';
    try {
      final DateTime syncTime = DateTime.parse(lastSyncTime);
      final Duration diff = DateTime.now().difference(syncTime);
      if (diff.inMinutes < 1) return 'Baru saja';
      if (diff.inHours < 1) return '${diff.inMinutes} menit lalu';
      if (diff.inDays < 1) return '${diff.inHours} jam lalu';
      return '${diff.inDays} hari lalu';
    } catch (e) {
      return 'Tidak diketahui';
    }
  }

  /// Build info row for QR dialog
  static Widget _buildInfoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(
            '$label: ',
            style: const TextStyle(fontWeight: FontWeight.w500),
          ),
          Expanded(
            child: Text(value),
          ),
        ],
      ),
    );
  }

  /// Share QR Code as image
  static Future<void> _shareQRCode(BuildContext context, GlobalKey qrKey, GateCheckFormData formData) async {
    try {
      // Capture QR code as image
      RenderRepaintBoundary boundary = qrKey.currentContext!.findRenderObject() as RenderRepaintBoundary;
      ui.Image image = await boundary.toImage(pixelRatio: 3.0);
      ByteData? byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      Uint8List pngBytes = byteData!.buffer.asUint8List();

      // Save to temporary file
      final directory = await getTemporaryDirectory();
      final file = File('${directory.path}/guest_qr_${DateTime.now().millisecondsSinceEpoch}.png');
      await file.writeAsBytes(pngBytes);

      // Share the file
      await Share.shareXFiles([XFile(file.path)], 
        text: 'QR Code Tamu - ${formData.guestName ?? formData.driverName ?? 'Guest'} (${formData.vehiclePlate ?? 'N/A'})'
      );

      SatpamDashboardHelpers.showSnackBar(
        context,
        'QR Code berhasil dibagikan',
      );
    } catch (e) {
      SatpamDashboardHelpers.showSnackBar(
        context,
        'Error membagikan QR Code: $e',
        isError: true,
      );
    }
  }

  /// Print QR Code as PDF (Alternative implementation without PDF dependency)
  static Future<void> _printQRCode(BuildContext context, String qrData, GateCheckFormData formData) async {
    try {
      // Show alternative printing options
      _showPrintAlternatives(context, qrData, formData);
      return;
      
      // Original PDF implementation commented out due to dependency conflicts
      /*
      // Create PDF document
      final pdf = pw.Document();

      // Generate QR code image for PDF
      final qrImage = await QrPainter(
        data: qrData,
        version: QrVersions.auto,
        errorCorrectionLevel: QrErrorCorrectLevel.M,
        gapless: false,
      ).toImage(300);

      final qrImageData = await qrImage.toByteData(format: ui.ImageByteFormat.png);
      final qrPngBytes = qrImageData!.buffer.asUint8List();

      pdf.addPage(
        pw.Page(
          pageFormat: PdfPageFormat.a4,
          build: (pw.Context context) {
            return pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.center,
              children: [
                // Header
                pw.Container(
                  alignment: pw.Alignment.center,
                  margin: const pw.EdgeInsets.only(bottom: 20),
                  child: pw.Column(
                    children: [
                      pw.Text(
                        'QR CODE AKSES TAMU',
                        style: pw.TextStyle(
                          fontSize: 24,
                          fontWeight: pw.FontWeight.bold,
                        ),
                      ),
                      pw.SizedBox(height: 8),
                      pw.Text(
                        companyName != null ? '$companyName Management' : 'Agrinova Palm Oil Management',
                        style: pw.TextStyle(
                          fontSize: 16,
                          color: PdfColors.grey700,
                        ),
                      ),
                    ],
                  ),
                ),

                // QR Code
                pw.Container(
                  alignment: pw.Alignment.center,
                  margin: const pw.EdgeInsets.symmetric(vertical: 20),
                  padding: const pw.EdgeInsets.all(20),
                  decoration: pw.BoxDecoration(
                    border: pw.Border.all(color: PdfColors.grey300, width: 2),
                    borderRadius: pw.BorderRadius.circular(12),
                  ),
                  child: pw.Image(
                    pw.MemoryImage(qrPngBytes),
                    width: 200,
                    height: 200,
                  ),
                ),

                // Guest Information
                pw.Container(
                  margin: const pw.EdgeInsets.only(top: 20),
                  padding: const pw.EdgeInsets.all(20),
                  decoration: pw.BoxDecoration(
                    border: pw.Border.all(color: PdfColors.grey300),
                    borderRadius: pw.BorderRadius.circular(8),
                  ),
                  child: pw.Column(
                    crossAxisAlignment: pw.CrossAxisAlignment.start,
                    children: [
                      pw.Text(
                        'INFORMASI TAMU',
                        style: pw.TextStyle(
                          fontSize: 16,
                          fontWeight: pw.FontWeight.bold,
                        ),
                      ),
                      pw.SizedBox(height: 12),
                      _buildPdfInfoRow('Nama', formData.guestName ?? formData.driverName ?? 'N/A'),
                      _buildPdfInfoRow('Perusahaan', formData.guestCompany ?? 'N/A'),
                      _buildPdfInfoRow('No. Plat Kendaraan', formData.vehiclePlate ?? 'N/A'),
                      _buildPdfInfoRow('Tujuan', formData.purposeOfVisit ?? formData.destination ?? 'N/A'),
                      _buildPdfInfoRow('Jenis Kendaraan', formData.vehicleType ?? 'N/A'),
                      if (formData.loadType.isNotEmpty)
                        _buildPdfInfoRow('Jenis Muatan', formData.loadType),
                      if (formData.loadVolume > 0)
                        _buildPdfInfoRow('Volume Muatan', '${formData.loadVolume.toStringAsFixed(1)} Kg'),
                    ],
                  ),
                ),

                pw.Spacer(),

                // Footer
                pw.Container(
                  alignment: pw.Alignment.center,
                  child: pw.Column(
                    children: [
                      pw.Text(
                        'QR Code ini valid untuk masuk dan keluar hari ini',
                        style: pw.TextStyle(
                          fontSize: 12,
                          color: PdfColors.grey600,
                        ),
                      ),
                      pw.SizedBox(height: 8),
                      pw.Text(
                        'Dicetak pada: ${DateTime.now().toString().split('.')[0]}',
                        style: pw.TextStyle(
                          fontSize: 10,
                          color: PdfColors.grey500,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      );

      // Print or save PDF
      await Printing.layoutPdf(
        onLayout: (PdfPageFormat format) async => pdf.save(),
        name: 'QR_Code_Tamu_${formData.vehiclePlate ?? 'Guest'}_${DateTime.now().millisecondsSinceEpoch}',
      );

      SatpamDashboardHelpers.showSnackBar(
        context,
        'QR Code siap untuk dicetak',
      );
      */
    } catch (e) {
      SatpamDashboardHelpers.showSnackBar(
        context,
        'Error mencetak QR Code: $e',
        isError: true,
      );
    }
  }

  /// Show alternative printing options when PDF is unavailable
  static void _showPrintAlternatives(BuildContext context, String qrData, GateCheckFormData formData) {
    final GlobalKey qrKey = GlobalKey();
    
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.print, color: Colors.blue),
            SizedBox(width: 8),
            Text('Opsi Cetak QR Code'),
          ],
        ),
        content: SizedBox(
          width: double.maxFinite,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // QR Code widget for sharing
                RepaintBoundary(
                  key: qrKey,
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    color: Colors.white,
                    child: QrImageView(
                      data: qrData,
                      version: QrVersions.auto,
                      size: 200.0,
                      backgroundColor: Colors.white,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                const Text(
                  'Fitur cetak PDF sementara tidak tersedia. Silakan gunakan alternatif berikut:',
                  style: TextStyle(fontSize: 14),
                ),
                const SizedBox(height: 16),
            ListTile(
              leading: const Icon(Icons.share, color: Colors.green),
              title: const Text('Bagikan QR Code'),
              subtitle: const Text('Simpan atau kirim gambar QR code'),
              onTap: () {
                Navigator.of(context).pop();
                _shareQRCode(context, qrKey, formData);
              },
            ),
            ListTile(
              leading: const Icon(Icons.screenshot, color: Colors.orange),
              title: const Text('Screenshot QR Code'),
              subtitle: const Text('Ambil screenshot dari layar QR code'),
              onTap: () {
                Navigator.of(context).pop();
                SatpamDashboardHelpers.showSnackBar(
                  context,
                  'Silakan screenshot layar QR Code untuk mencetak',
                );
              },
            ),
            ],
          ),
        ),
      ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Tutup'),
          ),
        ],
      ),
    );
  }

  /// Build info row for PDF (commented out due to dependency conflicts)
  /*
  static pw.Widget _buildPdfInfoRow(String label, String value) {
    return pw.Container(
      margin: const pw.EdgeInsets.only(bottom: 6),
      child: pw.Row(
        mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
        children: [
          pw.Text(
            '$label:',
            style: pw.TextStyle(
              fontWeight: pw.FontWeight.bold,
              fontSize: 12,
            ),
          ),
          pw.Expanded(
            child: pw.Text(
              value,
              textAlign: pw.TextAlign.right,
              style: const pw.TextStyle(fontSize: 12),
            ),
          ),
        ],
      ),
    );
  }
  */
}

/// POS Settings Dialog Widget
class _POSSettingsDialog extends StatefulWidget {
  const _POSSettingsDialog();

  @override
  State<_POSSettingsDialog> createState() => _POSSettingsDialogState();
}

class _POSSettingsDialogState extends State<_POSSettingsDialog> {
  final TextEditingController _posNumberController = TextEditingController();
  final TextEditingController _posNameController = TextEditingController();
  bool _isLoading = false;

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<POSSettings>(
      future: POSSettingsService.getSettings(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const AlertDialog(
            title: Row(
              children: [
                SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)),
                SizedBox(width: 12),
                Text('Memuat Pengaturan POS...'),
              ],
            ),
            content: SizedBox(height: 100),
          );
        }
        
        final currentSettings = snapshot.data ?? POSSettings(
          posNumber: 'GATE-01',
          posName: 'Gerbang Utama',
          gateId: 'GATE-01',
          enabled: true,
        );
        
        // Set controller values
        if (_posNumberController.text.isEmpty) {
          _posNumberController.text = currentSettings.posNumber;
          _posNameController.text = currentSettings.posName;
        }
        
        return AlertDialog(
          title: Row(
            children: [
              Icon(Icons.location_on, color: Colors.indigo[600]),
              const SizedBox(width: 8),
              const Text('Pengaturan POS'),
            ],
          ),
          content: SizedBox(
            width: double.maxFinite,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Current POS info card
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.indigo[50],
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: Colors.indigo[200]!),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Row(
                          children: [
                            Icon(Icons.info, color: Colors.indigo, size: 20),
                            SizedBox(width: 8),
                            Text(
                              'Informasi POS Saat Ini',
                              style: TextStyle(
                                fontWeight: FontWeight.bold,
                                color: Colors.indigo,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Text('Nomor POS: ${currentSettings.posNumber}'),
                        Text('Nama: ${currentSettings.posName}'),
                        Text('Gate ID: ${currentSettings.gateId}'),
                        Text('Status: ${currentSettings.enabled ? 'Aktif' : 'Tidak Aktif'}'),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  
                  // Form fields
                  TextField(
                    controller: _posNumberController,
                    decoration: const InputDecoration(
                      labelText: 'Nomor POS',
                      border: OutlineInputBorder(),
                      prefixIcon: Icon(Icons.numbers),
                    ),
                  ),
                  const SizedBox(height: 16),
                  
                  TextField(
                    controller: _posNameController,
                    decoration: const InputDecoration(
                      labelText: 'Nama POS',
                      border: OutlineInputBorder(),
                      prefixIcon: Icon(Icons.location_on),
                    ),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Batal'),
            ),
            ElevatedButton(
              onPressed: _isLoading ? null : () async {
                setState(() => _isLoading = true);
                
                try {
                  final newSettings = POSSettings(
                    posNumber: _posNumberController.text.trim(),
                    posName: _posNameController.text.trim(),
                    gateId: _posNumberController.text.trim(),
                    enabled: true,
                  );
                  
                  await POSSettingsService.saveSettings(newSettings);
                  
                  if (context.mounted) {
                    Navigator.pop(context);
                    SatpamDashboardHelpers.showSnackBar(
                      context,
                      'Pengaturan POS berhasil disimpan',
                    );
                  }
                } catch (e) {
                  if (context.mounted) {
                    SatpamDashboardHelpers.showSnackBar(
                      context,
                      'Gagal menyimpan pengaturan: $e',
                      isError: true,
                    );
                  }
                } finally {
                  if (mounted) {
                    setState(() => _isLoading = false);
                  }
                }
              },
              child: _isLoading 
                  ? const SizedBox(
                      width: 20, 
                      height: 20, 
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Text('Simpan'),
            ),
          ],
        );
      },
    );
  }

  @override
  void dispose() {
    _posNumberController.dispose();
    _posNameController.dispose();
    super.dispose();
  }
}