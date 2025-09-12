class AppConfig {
  static const String appName = 'Agrinova Mobile';
  static const String appVersion = '1.0.0';
  static const int appBuildNumber = 1;
  
  // API Configuration - Go GraphQL API on port 8080
  // For Android emulator: use 10.0.2.2 instead of localhost
  // For iOS simulator: use localhost (or manually set IP)
  // For real devices: use manual IP configuration
  static const String baseUrl = 'http://10.0.2.2:8080'; // Go GraphQL API
  static const String webBaseUrl = 'http://localhost:8080'; // Go GraphQL API
  static const String graphqlEndpoint = '/graphql'; // GraphQL endpoint
  static const String wsEndpoint = '/ws'; // WebSocket endpoint
  
  // GraphQL URLs
  static String get graphqlUrl => '$baseUrl$graphqlEndpoint';
  static String get graphqlWsUrl => '${baseUrl.replaceFirst('http', 'ws')}$wsEndpoint';
  
  // JWT Configuration
  static const Duration jwtAccessTokenExpiry = Duration(minutes: 15);
  static const Duration jwtRefreshTokenExpiry = Duration(days: 7);
  static const Duration jwtOfflineTokenExpiry = Duration(days: 30);
  
  // Storage Configuration
  static const String secureStorageKey = 'agrinova_secure_storage';
  static const String jwtAccessTokenKey = 'jwt_access_token';
  static const String jwtRefreshTokenKey = 'jwt_refresh_token';
  static const String jwtOfflineTokenKey = 'jwt_offline_token';
  static const String userDataKey = 'user_data';
  static const String deviceIdKey = 'device_id';
  static const String deviceFingerprintKey = 'device_fingerprint';
  
  // Database Configuration
  static const String databaseName = 'agrinova.db';
  static const int databaseVersion = 2;
  
  // Biometric Configuration
  static const String biometricReasonText = 'Authenticate to access Agrinova';
  static const String biometricFallbackTitle = 'Use PIN/Pattern';
  
  // Network Configuration
  static const Duration networkTimeout = Duration(seconds: 30);
  static const int maxRetryAttempts = 3;
  
  // Sync Configuration
  static const Duration syncInterval = Duration(minutes: 15);
  static const int maxSyncBatchSize = 100;
  
  // Environment flags
  static const bool isDebug = true;
  static const bool enableLogging = true;
  static const bool enableBiometrics = true;
  static const bool enableOfflineMode = true;
  
  // Role-based configurations
  static const Map<String, String> roleDisplayNames = {
    'mandor': 'Mandor',
    'asisten': 'Asisten',
    'satpam': 'Satpam',
    'manager': 'Manager',
    'area_manager': 'Area Manager',
    'company_admin': 'Company Admin',
    'super_admin': 'Super Admin',
  };
  
  // Role-based permissions and capabilities
  static const Map<String, List<String>> rolePermissions = {
    'mandor': [
      'harvest_input',
      'harvest_view_own',
      'offline_mode',
    ],
    'asisten': [
      'harvest_approval',
      'harvest_view_division',
      'monitoring_division',
      'offline_mode',
      'realtime_notifications',
    ],
    'satpam': [
      'gate_check',
      'gate_log_view',
      'qr_scanner',
      'offline_mode',
    ],
    'manager': [
      'harvest_view_estate',
      'monitoring_estate',
      'reporting_estate',
      'gate_log_estate',
      'offline_mode',
      'realtime_notifications',
    ],
    'area_manager': [
      'harvest_view_multi_estate',
      'monitoring_multi_estate',
      'reporting_multi_estate',
      'gate_log_multi_estate',
      'manager_reports',
      'cross_estate_oversight',
      'offline_mode',
      'realtime_notifications',
    ],
    'company_admin': [
      'user_management',
      'estate_management',
      'division_management',
      'harvest_view_company',
      'monitoring_company',
      'reporting_company',
      'system_configuration',
      'realtime_notifications',
    ],
    'super_admin': [
      'multi_company_access',
      'user_management_global',
      'system_administration',
      'harvest_view_all',
      'monitoring_global',
      'reporting_global',
      'security_management',
      'audit_logs',
      'realtime_notifications',
    ],
  };
  
  // Role hierarchy for reporting structure
  static const Map<String, List<String>> roleHierarchy = {
    'mandor': ['asisten'],
    'asisten': ['manager'],
    'satpam': ['manager'],
    'manager': ['area_manager'],
    'area_manager': ['company_admin'],
    'company_admin': ['super_admin'],
    'super_admin': [],
  };
  
  // Feature flags
  static const Map<String, bool> featureFlags = {
    'offline_first': true,
    'biometric_auth': true,
    'jwt_authentication': true,
    'realtime_notifications': true,
    'qr_scanner': true,
    'gate_check': true,
    'harvest_input': true,
    'approval_workflow': true,
  };
}