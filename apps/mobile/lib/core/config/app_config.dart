import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:device_info_plus/device_info_plus.dart';

class AppConfig {
  static late PackageInfo _packageInfo;
  static late DeviceInfoPlugin _deviceInfo;
  static late String _deviceId;
  static late Map<String, dynamic> _deviceDetails;

  // App Information
  static String get appName => _packageInfo.appName;
  static String get packageName => _packageInfo.packageName;
  static String get version => _packageInfo.version;
  static String get buildNumber => _packageInfo.buildNumber;
  static String get fullVersion => '$version+$buildNumber';

  // Device Information
  static String get deviceId => _deviceId;
  static Map<String, dynamic> get deviceDetails => _deviceDetails;

  // Environment Configuration
  static bool get debugMode => kDebugMode;
  static bool get releaseMode => kReleaseMode;
  static bool get profileMode => kProfileMode;

  // API Configuration
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3001/api/v1',
  );

  static const String websocketUrl = String.fromEnvironment(
    'WEBSOCKET_URL',
    defaultValue: 'ws://localhost:3001',
  );

  // Database Configuration
  static const String databaseName = 'agrinova_local.db';
  static const int databaseVersion = 1;

  // Cache Configuration
  static const int cacheMaxAge = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
  static const int maxCacheSize = 100 * 1024 * 1024; // 100 MB

  // Sync Configuration
  static const int syncIntervalMinutes = 15;
  static const int maxRetryAttempts = 3;
  static const int retryDelaySeconds = 5;

  // Security Configuration
  static const int sessionTimeoutMinutes = 30;
  static const int maxLoginAttempts = 5;
  static const int lockoutDurationMinutes = 15;

  // Offline Configuration
  static const int maxOfflineDays = 7;
  static const int offlineDataRetentionDays = 30;

  // Network Configuration
  static const int connectionTimeoutSeconds = 30;
  static const int receiveTimeoutSeconds = 60;
  static const int sendTimeoutSeconds = 60;

  // File Upload Configuration
  static const int maxFileSize = 10 * 1024 * 1024; // 10 MB
  static const List<String> allowedImageTypes = ['jpg', 'jpeg', 'png'];
  static const List<String> allowedDocumentTypes = ['pdf', 'doc', 'docx'];

  // Notification Configuration
  static const String notificationChannelId = 'agrinova_notifications';
  static const String notificationChannelName = 'Agrinova Notifications';
  static const String notificationChannelDescription = 'Notifications for Agrinova app';

  // Location Configuration
  static const double locationAccuracy = 10.0; // meters
  static const int locationTimeoutSeconds = 30;

  // Camera Configuration
  static const double imageQuality = 0.8;
  static const int maxImageWidth = 1920;
  static const int maxImageHeight = 1080;

  // UI Configuration
  static const Duration animationDuration = Duration(milliseconds: 300);
  static const Duration splashDuration = Duration(seconds: 3);
  static const Duration snackBarDuration = Duration(seconds: 4);

  // Logging Configuration
  static const bool enableLogging = true;
  static const int maxLogFiles = 5;
  static const int maxLogFileSize = 5 * 1024 * 1024; // 5 MB

  // Feature Flags
  static const bool enableBiometricAuth = true;
  static const bool enableOfflineMode = true;
  static const bool enablePushNotifications = true;
  static const bool enableLocationTracking = true;
  static const bool enableCrashReporting = true;

  // Role-specific features
  static const Map<String, List<String>> roleFeatures = {
    'MANDOR': [
      'panen_input',
      'employee_management',
      'tbs_recording',
      'offline_sync',
    ],
    'ASISTEN': [
      'panen_approval',
      'mandor_management',
      'reports_view',
      'notifications',
      'offline_sync',
    ],
    'MANAGER': [
      'reports_view',
      'estate_overview',
      'user_management',
      'notifications',
    ],
    'AREA_MANAGER': [
      'multi_estate_view',
      'advanced_reports',
      'user_management',
      'notifications',
    ],
    'SATPAM': [
      'gate_check',
      'truck_monitoring',
      'qr_scanning',
      'offline_sync',
    ],
    'ADMIN': [
      'system_admin',
      'user_management',
      'estate_management',
      'reports_view',
      'notifications',
    ],
  };

  static Future<void> init() async {
    _packageInfo = await PackageInfo.fromPlatform();
    _deviceInfo = DeviceInfoPlugin();
    
    // Get device details based on platform
    if (defaultTargetPlatform == TargetPlatform.android) {
      final androidInfo = await _deviceInfo.androidInfo;
      _deviceId = androidInfo.id;
      _deviceDetails = {
        'platform': 'android',
        'model': androidInfo.model,
        'manufacturer': androidInfo.manufacturer,
        'version': androidInfo.version.release,
        'sdkInt': androidInfo.version.sdkInt,
        'brand': androidInfo.brand,
        'device': androidInfo.device,
        'product': androidInfo.product,
        'isPhysicalDevice': androidInfo.isPhysicalDevice,
      };
    } else if (defaultTargetPlatform == TargetPlatform.iOS) {
      final iosInfo = await _deviceInfo.iosInfo;
      _deviceId = iosInfo.identifierForVendor ?? 'unknown';
      _deviceDetails = {
        'platform': 'ios',
        'model': iosInfo.model,
        'name': iosInfo.name,
        'systemName': iosInfo.systemName,
        'systemVersion': iosInfo.systemVersion,
        'localizedModel': iosInfo.localizedModel,
        'isPhysicalDevice': iosInfo.isPhysicalDevice,
      };
    } else {
      _deviceId = 'unknown';
      _deviceDetails = {
        'platform': 'unknown',
      };
    }
  }

  // Helper methods
  static bool hasFeature(String userRole, String feature) {
    final features = roleFeatures[userRole];
    return features?.contains(feature) ?? false;
  }

  static bool get isAndroid => defaultTargetPlatform == TargetPlatform.android;
  static bool get isIOS => defaultTargetPlatform == TargetPlatform.iOS;
  static bool get isMobile => isAndroid || isIOS;

  static String get platformName {
    if (isAndroid) return 'MOBILE_ANDROID';
    if (isIOS) return 'MOBILE_IOS';
    return 'UNKNOWN';
  }

  // Environment-specific configurations
  static Map<String, String> get headers => {
    'Content-Type': 'application/json',
    'User-Agent': '$appName/$fullVersion',
    'X-Platform': platformName,
    'X-Device-ID': deviceId,
    'X-App-Version': fullVersion,
  };

  // Development configurations
  static bool get showDebugInfo => debugMode;
  static bool get enableNetworkLogging => debugMode;
  static bool get enablePerformanceMonitoring => !debugMode;

  // Get environment-specific base URL
  static String getBaseUrl() {
    if (debugMode) {
      return 'http://10.0.2.2:3001/api/v1'; // Android emulator
    }
    return baseUrl;
  }

  static String getWebSocketUrl() {
    if (debugMode) {
      return 'ws://10.0.2.2:3001'; // Android emulator
    }
    return websocketUrl;
  }

  // Validation methods
  static bool isValidImageFile(String fileName) {
    final extension = fileName.split('.').last.toLowerCase();
    return allowedImageTypes.contains(extension);
  }

  static bool isValidDocumentFile(String fileName) {
    final extension = fileName.split('.').last.toLowerCase();
    return allowedDocumentTypes.contains(extension);
  }

  static bool isFileSizeValid(int fileSize) {
    return fileSize <= maxFileSize;
  }

  // Debug information
  static Map<String, dynamic> getDebugInfo() {
    return {
      'app': {
        'name': appName,
        'version': fullVersion,
        'package': packageName,
        'environment': debugMode ? 'debug' : 'release',
      },
      'device': _deviceDetails,
      'config': {
        'baseUrl': getBaseUrl(),
        'websocketUrl': getWebSocketUrl(),
        'databaseName': databaseName,
        'databaseVersion': databaseVersion,
      },
      'features': {
        'biometricAuth': enableBiometricAuth,
        'offlineMode': enableOfflineMode,
        'pushNotifications': enablePushNotifications,
        'locationTracking': enableLocationTracking,
      },
    };
  }
}