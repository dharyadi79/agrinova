import 'dart:async';
import 'dart:io';
import 'package:logger/logger.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter/foundation.dart';
import '../constants/api_constants.dart';


enum Environment { development, staging, production }

class ConfigService {
  static final Logger _logger = Logger();
  static ConfigService? _instance;
  static final _configController = StreamController<ConfigData>.broadcast();
  
  static const String _manualIpKey = 'manual_server_ip';
  static const String _manualIpEnabledKey = 'manual_ip_enabled';
  static const String _environmentKey = 'app_environment';
  static const String _apiPortKey = 'api_server_port';
  static const int _defaultGraphQLPort = 8080; // Default port for Go GraphQL API
  
  ConfigService._internal();
  
  static ConfigService get instance {
    _instance ??= ConfigService._internal();
    return _instance!;
  }

  /// Stream of configuration changes
  static Stream<ConfigData> get configStream => _configController.stream;

  /// Initialize configuration service
  static Future<ConfigData> initialize() async {
    try {
      _logger.i('⚙️ Initializing ConfigService...');
      
      final config = await _loadConfiguration();
      _syncApiConstants(config);
      _configController.add(config);
      
      _logger.i('✅ ConfigService initialized');
      _logger.i('   Environment: ${config.environment.name}');
      _logger.i('   Server URL: ${config.baseUrl}');
      _logger.i('   Manual IP: ${config.manualIPEnabled ? config.manualIP : 'disabled'}');
      
      return config;
    } catch (e) {
      _logger.e('❌ ConfigService initialization failed: $e');
      rethrow;
    }
  }

  /// Load configuration from storage
  static Future<ConfigData> _loadConfiguration() async {
    final prefs = await SharedPreferences.getInstance();
    
    // Get environment
    final envString = prefs.getString(_environmentKey);
    final environment = _parseEnvironment(envString);
    
    // Get manual IP settings
    final manualIP = prefs.getString(_manualIpKey);
    final manualIPEnabled = prefs.getBool(_manualIpEnabledKey) ?? false;
    final apiPort = prefs.getInt(_apiPortKey) ?? _defaultGraphQLPort;
    
    final hasManualIP = manualIPEnabled && manualIP != null && manualIP.isNotEmpty;
    final shouldUseManualIP = hasManualIP && environment != Environment.production;

    String baseUrl;
    
    if (shouldUseManualIP) {
      // Use manual IP for Go GraphQL API
      baseUrl = 'http://$manualIP:$apiPort';
      _logger.d('🔧 Using manual IP configuration for GraphQL API: $baseUrl');
    } else {
      if (hasManualIP && environment == Environment.production) {
        _logger.w('WARNING: Manual IP is enabled but ignored in production environment');
      }
      // Use fallback based on environment for Go GraphQL API
      baseUrl = _getFallbackUrl(environment, apiPort);
      _logger.d('🔄 Using fallback URL for GraphQL API: $baseUrl');
    }
    
    return ConfigData(
      environment: environment,
      baseUrl: baseUrl,
      apiPort: apiPort,
      manualIP: manualIP,
      manualIPEnabled: manualIPEnabled,
      isOnline: shouldUseManualIP,
    );
  }

  /// Get fallback URL based on environment with platform detection
  /// Returns base URL for Go GraphQL API (no /api/v1 prefix needed)
  static String _getFallbackUrl(Environment environment, int port) {
    String baseUrl;
    switch (environment) {
      case Environment.development:
        // Smart platform detection for development
        if (Platform.isAndroid) {
          // Changed to localhost to support BOTH Emulator (with adb reverse) and Real Device (with adb reverse)
          // Previously 10.0.2.2 only worked for Emulators
          baseUrl = 'http://localhost:$port';
        } else if (Platform.isIOS) {
          // iOS simulator can use localhost
          baseUrl = 'http://localhost:$port';
        } else {
          // Fallback for other platforms
          baseUrl = 'http://localhost:$port';
        }
        break;
      case Environment.staging:
        baseUrl = 'https://staging.agrinova.com';
        break;
      case Environment.production:
        baseUrl = 'https://api.kskgroup.web.id';
        break;
    }
    
    // Return base URL without /api/v1 prefix for GraphQL API
    return baseUrl;
  }

  /// Parse environment from string
  static Environment _parseEnvironment(String? envString) {
    if (kDebugMode) {
      // Debug mode defaults to development
      switch (envString) {
        case 'staging':
          return Environment.staging;
        case 'production':
          return Environment.production;
        default:
          return Environment.development;
      }
    } else {
      // Release mode defaults to production
      switch (envString) {
        case 'development':
          return Environment.development;
        case 'staging':
          return Environment.staging;
        default:
          return Environment.production;
      }
    }
  }

  /// Get current configuration
  static Future<ConfigData> getConfig() async {
    return await _loadConfiguration();
  }

  /// Set manual IP configuration with enhanced validation and logging
  static Future<void> setManualIP(String ip, {bool enabled = true}) async {
    try {
      _logger.i('🔧 Setting manual IP: $ip (enabled: $enabled)');
      
      // Basic validation
      if (ip.trim().isEmpty) {
        throw ArgumentError('IP address cannot be empty');
      }
      
      final cleanIP = ip.trim();
      
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_manualIpKey, cleanIP);
      await prefs.setBool(_manualIpEnabledKey, enabled);
      
      // Reload configuration and notify listeners
      final config = await _loadConfiguration();
      _syncApiConstants(config);
      _configController.add(config);
      
      _logger.i('✅ Manual IP configuration updated');
      _logger.i('   IP: $cleanIP');
      _logger.i('   Enabled: $enabled');
      _logger.i('   New Base URL: ${config.baseUrl}');
      
      // Add a small delay to ensure configuration propagates
      await Future.delayed(const Duration(milliseconds: 200));
      
    } catch (e) {
      _logger.e('❌ Failed to set manual IP: $e');
      rethrow;
    }
  }

  /// Quick setup methods for common configurations
  static Future<void> useAndroidEmulator({int port = _defaultGraphQLPort}) async {
    await setManualIP('10.0.2.2', enabled: true);
    await setAPIPort(port);
    _logger.i('📱 Configured for Android emulator GraphQL API (10.0.2.2:$port)');
  }

  static Future<void> useIOSSimulator({int port = _defaultGraphQLPort}) async {
    await setManualIP('localhost', enabled: true);
    await setAPIPort(port);
    _logger.i('📱 Configured for iOS simulator GraphQL API (localhost:$port)');
  }

  static Future<void> useManualIP(String hostIP, {int port = _defaultGraphQLPort}) async {
    await setManualIP(hostIP, enabled: true);
    await setAPIPort(port);
    _logger.i('📱 Configured for manual IP GraphQL API ($hostIP:$port)');
  }

  /// Auto-detect and configure for current platform
  static Future<void> autoConfigurePlatform({int port = _defaultGraphQLPort}) async {
    try {
      if (Platform.isAndroid) {
        await useAndroidEmulator(port: port);
      } else if (Platform.isIOS) {
        await useIOSSimulator(port: port);
      } else {
        _logger.w('⚠️ Unknown platform, using localhost');
        await useIOSSimulator(port: port);
      }
    } catch (e) {
      _logger.e('❌ Auto-configure platform failed: $e');
      rethrow;
    }
  }

  /// Enable/disable manual IP
  static Future<void> setManualIPEnabled(bool enabled) async {
    try {
      _logger.i('🔧 Setting manual IP enabled: $enabled');
      
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_manualIpEnabledKey, enabled);
      
      // Reload configuration
      final config = await _loadConfiguration();
      _syncApiConstants(config);
      _configController.add(config);
      
      _logger.i('✅ Manual IP enabled setting updated');
    } catch (e) {
      _logger.e('❌ Failed to set manual IP enabled: $e');
      rethrow;
    }
  }

  /// Set API port with validation and enhanced logging
  static Future<void> setAPIPort(int port) async {
    try {
      _logger.i('🔧 Setting API port: $port');
      
      // Validate port range
      if (port < 1 || port > 65535) {
        throw ArgumentError('Port must be between 1 and 65535, got: $port');
      }
      
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_apiPortKey, port);
      
      // Reload configuration and notify listeners
      final config = await _loadConfiguration();
      _syncApiConstants(config);
      _configController.add(config);
      
      _logger.i('✅ API port updated');
      _logger.i('   Port: $port');
      _logger.i('   New Base URL: ${config.baseUrl}');
      
      // Add a small delay to ensure configuration propagates
      await Future.delayed(const Duration(milliseconds: 200));
      
    } catch (e) {
      _logger.e('❌ Failed to set API port: $e');
      rethrow;
    }
  }

  /// Set environment
  static Future<void> setEnvironment(Environment environment) async {
    try {
      _logger.i('🔧 Setting environment: ${environment.name}');
      
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_environmentKey, environment.name);
      
      // Reload configuration
      final config = await _loadConfiguration();
      _syncApiConstants(config);
      _configController.add(config);
      
      _logger.i('✅ Environment updated');
    } catch (e) {
      _logger.e('❌ Failed to set environment: $e');
      rethrow;
    }
  }

  /// Refresh configuration
  static Future<void> refreshConfiguration() async {
    try {
      _logger.i('🔄 Refreshing configuration...');
      
      // Reload configuration
      final config = await _loadConfiguration();
      _syncApiConstants(config);
      _configController.add(config);
      
      _logger.i('✅ Configuration refreshed');
    } catch (e) {
      _logger.e('❌ Failed to refresh configuration: $e');
      rethrow;
    }
  }

  /// Test connection to configured server
  static Future<bool> testConnection() async {
    try {
      _logger.i('🔍 Testing server connection...');
      
      final config = await getConfig();
      
      if (!config.manualIPEnabled || config.manualIP == null || config.manualIP!.isEmpty) {
        _logger.w('❌ No server configuration available');
        return false;
      }
      
      // Perform actual HTTP health check
      return await _performHealthCheck(config.baseUrl);
      
    } catch (e) {
      _logger.e('❌ Connection test failed: $e');
      return false;
    }
  }
  
  /// Perform actual HTTP health check
  static Future<bool> _performHealthCheck(String baseUrl) async {
    try {
      final client = HttpClient();
      client.connectionTimeout = const Duration(seconds: 10);
      
      // Try multiple health endpoints (baseUrl already includes /api/v1)
      final healthEndpoints = [
        '$baseUrl/health', // /api/v1/health
        baseUrl.replaceAll('/api/v1', '/health'), // Try root /health
        baseUrl.replaceAll('/api/v1', '/api/health'), // Try /api/health
        baseUrl.replaceAll('/api/v1', ''), // Just try the base URL without /api/v1
      ];
      
      for (final endpoint in healthEndpoints) {
        try {
          _logger.d('🔍 Trying health check: $endpoint');
          final uri = Uri.parse(endpoint);
          final request = await client.getUrl(uri);
          final response = await request.close();
          
          _logger.d('📊 Health check response from $endpoint: ${response.statusCode}');
          
          if (response.statusCode >= 200 && response.statusCode < 300) {
            client.close();
            _logger.i('✅ Server is reachable at: $endpoint');
            return true;
          }
        } catch (e) {
          _logger.d('❌ Health check failed for $endpoint: $e');
          continue; // Try next endpoint
        }
      }
      
      client.close();
      _logger.w('❌ All health check endpoints failed');
      return false;
      
    } catch (e) {
      _logger.e('❌ Health check failed: $e');
      return false;
    }
  }

  /// Reset all configuration to defaults
  static Future<void> resetToDefaults() async {
    try {
      _logger.i('🔄 Resetting configuration to defaults...');
      
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_manualIpKey);
      await prefs.remove(_manualIpEnabledKey);
      await prefs.remove(_environmentKey);
      await prefs.remove(_apiPortKey);
      
      // Configuration reset (no network discovery cache to clear)
      
      // Reload configuration
      final config = await _loadConfiguration();
      _syncApiConstants(config);
      _configController.add(config);
      
      _logger.i('✅ Configuration reset to defaults');
    } catch (e) {
      _logger.e('❌ Failed to reset configuration: $e');
      rethrow;
    }
  }

  /// Get configuration status for debugging
  static Future<Map<String, dynamic>> getStatus() async {
    try {
      final config = await getConfig();
      
      return {
        'environment': config.environment.name,
        'baseUrl': config.baseUrl,
        'apiPort': config.apiPort,
        'manualIP': config.manualIP,
        'manualIPEnabled': config.manualIPEnabled,
        'isOnline': config.isOnline,
        'configMode': 'manual_only',
        'lastUpdate': DateTime.now().toIso8601String(),
      };
    } catch (e) {
      return {
        'error': e.toString(),
        'lastUpdate': DateTime.now().toIso8601String(),
      };
    }
  }

  /// Keep API constants aligned with persisted config.
  static void _syncApiConstants(ConfigData config) {
    ApiConstants.setBaseUrl(config.baseUrl);
    _logger.d('Synced ApiConstants base URL: ${ApiConstants.baseUrl}');
  }

  /// Dispose resources
  static void dispose() {
    _configController.close();
  }
}

/// Configuration data class
class ConfigData {
  final Environment environment;
  final String baseUrl;
  final int apiPort;
  final String? manualIP;
  final bool manualIPEnabled;
  final bool isOnline;

  const ConfigData({
    required this.environment,
    required this.baseUrl,
    required this.apiPort,
    this.manualIP,
    required this.manualIPEnabled,
    required this.isOnline,
  });

  @override
  String toString() {
    return 'ConfigData('
        'environment: ${environment.name}, '
        'baseUrl: $baseUrl, '
        'apiPort: $apiPort, '
        'manualIPEnabled: $manualIPEnabled, '
        'isOnline: $isOnline'
        ')';
  }

  /// Create copy with updated values
  ConfigData copyWith({
    Environment? environment,
    String? baseUrl,
    int? apiPort,
    String? manualIP,
    bool? manualIPEnabled,
    bool? isOnline,
  }) {
    return ConfigData(
      environment: environment ?? this.environment,
      baseUrl: baseUrl ?? this.baseUrl,
      apiPort: apiPort ?? this.apiPort,
      manualIP: manualIP ?? this.manualIP,
      manualIPEnabled: manualIPEnabled ?? this.manualIPEnabled,
      isOnline: isOnline ?? this.isOnline,
    );
  }
}

