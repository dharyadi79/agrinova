import 'dart:async';
import 'package:logger/logger.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// POS Settings Service for managing default POS configuration
/// 
/// This service manages POS (Point of Service) settings that are used
/// as default values throughout the gate check system.
class POSSettingsService {
  static final Logger _logger = Logger();
  static POSSettingsService? _instance;
  static final _settingsController = StreamController<POSSettings>.broadcast();
  
  static const String _posNumberKey = 'pos_number';
  static const String _posNameKey = 'pos_name';
  static const String _gateIdKey = 'gate_id';
  static const String _enabledKey = 'pos_settings_enabled';
  
  POSSettingsService._internal();
  
  static POSSettingsService get instance {
    _instance ??= POSSettingsService._internal();
    return _instance!;
  }

  /// Stream of POS settings changes
  static Stream<POSSettings> get settingsStream => _settingsController.stream;

  /// Initialize POS settings service
  static Future<POSSettings> initialize() async {
    try {
      _logger.i('⚙️ Initializing POSSettingsService...');
      
      final settings = await _loadSettings();
      _settingsController.add(settings);
      
      _logger.i('✅ POSSettingsService initialized');
      _logger.i('   POS Number: ${settings.posNumber}');
      _logger.i('   Gate ID: ${settings.gateId}');
      _logger.i('   Enabled: ${settings.enabled}');
      
      return settings;
    } catch (e) {
      _logger.e('❌ POSSettingsService initialization failed: $e');
      rethrow;
    }
  }

  /// Load POS settings from storage
  static Future<POSSettings> _loadSettings() async {
    final prefs = await SharedPreferences.getInstance();
    
    return POSSettings(
      posNumber: prefs.getString(_posNumberKey) ?? 'GATE-01',
      posName: prefs.getString(_posNameKey) ?? 'Gerbang Utama',
      gateId: prefs.getString(_gateIdKey) ?? 'GATE-01',
      enabled: prefs.getBool(_enabledKey) ?? true,
    );
  }

  /// Get current POS settings
  static Future<POSSettings> getSettings() async {
    return await _loadSettings();
  }

  /// Save POS settings (alias for updateSettings)
  static Future<void> saveSettings(POSSettings settings) async {
    await updateSettings(settings);
  }

  /// Update POS settings
  static Future<void> updateSettings(POSSettings settings) async {
    try {
      _logger.i('🔧 Updating POS settings...');
      
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_posNumberKey, settings.posNumber);
      await prefs.setString(_posNameKey, settings.posName);
      await prefs.setString(_gateIdKey, settings.gateId);
      await prefs.setBool(_enabledKey, settings.enabled);
      
      // Notify listeners
      _settingsController.add(settings);
      
      _logger.i('✅ POS settings updated');
      _logger.i('   POS Number: ${settings.posNumber}');
      _logger.i('   Gate ID: ${settings.gateId}');
      
    } catch (e) {
      _logger.e('❌ Failed to update POS settings: $e');
      rethrow;
    }
  }

  /// Set POS number (most commonly used setting)
  static Future<void> setPOSNumber(String posNumber) async {
    try {
      _logger.i('🔧 Setting POS number: $posNumber');
      
      final currentSettings = await getSettings();
      final updatedSettings = currentSettings.copyWith(
        posNumber: posNumber,
        gateId: posNumber, // Usually POS number matches gate ID
      );
      
      await updateSettings(updatedSettings);
      
      _logger.i('✅ POS number updated to: $posNumber');
      
    } catch (e) {
      _logger.e('❌ Failed to set POS number: $e');
      rethrow;
    }
  }


  /// Enable or disable POS settings
  static Future<void> setEnabled(bool enabled) async {
    try {
      _logger.i('🔧 Setting POS settings enabled: $enabled');
      
      final currentSettings = await getSettings();
      final updatedSettings = currentSettings.copyWith(enabled: enabled);
      
      await updateSettings(updatedSettings);
      
      _logger.i('✅ POS settings enabled updated: $enabled');
      
    } catch (e) {
      _logger.e('❌ Failed to set POS settings enabled: $e');
      rethrow;
    }
  }

  /// Reset POS settings to defaults
  static Future<void> resetToDefaults() async {
    try {
      _logger.i('🔄 Resetting POS settings to defaults...');
      
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_posNumberKey);
      await prefs.remove(_posNameKey);
      await prefs.remove(_gateIdKey);
      await prefs.remove(_enabledKey);
      
      // Reload and notify
      final settings = await _loadSettings();
      _settingsController.add(settings);
      
      _logger.i('✅ POS settings reset to defaults');
      
    } catch (e) {
      _logger.e('❌ Failed to reset POS settings: $e');
      rethrow;
    }
  }

  /// Get formatted POS info text
  static Future<String> getFormattedPOSInfo() async {
    final settings = await getSettings();
    if (!settings.enabled) {
      return 'POS Settings Disabled';
    }
    
    return 'POS: ${settings.posNumber} • ${settings.posName}';
  }

  /// Dispose resources
  static void dispose() {
    _settingsController.close();
  }
}

/// POS Settings data class
class POSSettings {
  final String posNumber;
  final String posName;
  final String gateId;
  final bool enabled;

  const POSSettings({
    required this.posNumber,
    required this.posName,
    required this.gateId,
    required this.enabled,
  });

  /// Create copy with updated values
  POSSettings copyWith({
    String? posNumber,
    String? posName,
    String? gateId,
    bool? enabled,
  }) {
    return POSSettings(
      posNumber: posNumber ?? this.posNumber,
      posName: posName ?? this.posName,
      gateId: gateId ?? this.gateId,
      enabled: enabled ?? this.enabled,
    );
  }

  @override
  String toString() {
    return 'POSSettings('
        'posNumber: $posNumber, '
        'posName: $posName, '
        'gateId: $gateId, '
        'enabled: $enabled'
        ')';
  }

  /// Convert to map for database storage
  Map<String, dynamic> toMap() {
    return {
      'pos_number': posNumber,
      'pos_name': posName,
      'gate_id': gateId,
      'enabled': enabled ? 1 : 0,
    };
  }

  /// Create from map (database)
  factory POSSettings.fromMap(Map<String, dynamic> map) {
    return POSSettings(
      posNumber: map['pos_number'] ?? 'GATE-01',
      posName: map['pos_name'] ?? 'Gerbang Utama',
      gateId: map['gate_id'] ?? 'GATE-01',
      enabled: (map['enabled'] ?? 1) == 1,
    );
  }
}