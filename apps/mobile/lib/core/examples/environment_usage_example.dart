/// Environment Service Usage Examples
/// 
/// This file demonstrates how to use the automatic environment configuration
/// system in the Agrinova Flutter application.

import 'package:flutter/foundation.dart';
import 'package:logger/logger.dart';

import '../services/environment_service.dart';
import '../services/config_service.dart';
import '../constants/api_constants.dart';

class EnvironmentUsageExamples {
  static final Logger _logger = Logger();

  /// Example 1: Initialize environment system at app startup
  static Future<void> initializeEnvironmentAtStartup() async {
    try {
      // Initialize environment service - automatically detects environment
      final envInfo = await EnvironmentService.initialize();
      
      _logger.i('Environment initialized: ${envInfo.environment.name}');
      _logger.i('Base URL: ${envInfo.baseUrl}');
      _logger.i('GraphQL URL: ${envInfo.graphqlUrl}');
      
      // Validate configuration
      final validation = await EnvironmentService.validateEnvironment();
      if (validation.isValid) {
        _logger.i('Environment configuration is valid');
      } else {
        _logger.w('Environment issues: ${validation.issues.join(', ')}');
      }
      
    } catch (e) {
      _logger.e('Environment initialization failed: $e');
    }
  }

  /// Example 2: Switch environment programmatically
  static Future<void> switchEnvironmentExample() async {
    try {
      // Get current environment
      final currentEnv = await EnvironmentService.getCurrentEnvironment();
      _logger.i('Current environment: ${currentEnv.name}');
      
      // Switch to development
      await EnvironmentService.switchToDevelopment();
      _logger.i('Switched to development: ${ApiConstants.baseUrl}');
      
      // Switch to production
      await EnvironmentService.switchToProduction();
      _logger.i('Switched to production: ${ApiConstants.baseUrl}');
      
      // Switch to staging
      await EnvironmentService.switchToStaging();
      _logger.i('Switched to staging: ${ApiConstants.baseUrl}');
      
    } catch (e) {
      _logger.e('Environment switching failed: $e');
    }
  }

  /// Example 3: Environment-aware URL configuration
  static void environmentAwareUrlUsage() {
    // These URLs automatically change based on current environment
    final graphqlUrl = ApiConstants.graphqlUrl;
    final websocketUrl = ApiConstants.websocketUrl;
    final currentEnv = ApiConstants.currentEnvironment;
    
    _logger.i('Current environment: $currentEnv');
    _logger.i('GraphQL URL: $graphqlUrl');
    _logger.i('WebSocket URL: $websocketUrl');
    
    // Environment detection
    if (ApiConstants.isDevelopment) {
      _logger.i('Running in development mode');
      // Development-specific logic
    } else if (ApiConstants.isProduction) {
      _logger.i('Running in production mode');
      // Production-specific logic
    }
  }

  /// Example 4: Environment validation and diagnostics
  static Future<void> environmentDiagnosticsExample() async {
    try {
      // Validate current environment
      final validation = await EnvironmentService.validateEnvironment();
      
      _logger.i('Environment validation:');
      _logger.i('  Valid: ${validation.isValid}');
      _logger.i('  Issues: ${validation.issues.join(', ')}');
      _logger.i('  Warnings: ${validation.warnings.join(', ')}');
      
      // Test connection
      final isConnected = await EnvironmentService.testEnvironmentConnection();
      _logger.i('Connection test: ${isConnected ? 'PASSED' : 'FAILED'}');
      
      // Get comprehensive environment info
      final envInfo = await EnvironmentService.getEnvironmentInfo();
      _logger.i('Environment details:');
      _logger.i('  Environment: ${envInfo.environment.name}');
      _logger.i('  Base URL: ${envInfo.baseUrl}');
      _logger.i('  Is Connected: ${envInfo.isConnected}');
      _logger.i('  Manual IP Enabled: ${envInfo.isManualIPEnabled}');
      _logger.i('  Debug Mode: ${envInfo.isDebugMode}');
      
    } catch (e) {
      _logger.e('Environment diagnostics failed: $e');
    }
  }

  /// Example 5: Listen to environment changes
  static void listenToEnvironmentChanges() {
    // Listen to environment changes
    EnvironmentService.environmentStream.listen((envInfo) {
      _logger.i('Environment changed to: ${envInfo.environment.name}');
      _logger.i('New base URL: ${envInfo.baseUrl}');
      
      // React to environment changes
      switch (envInfo.environment) {
        case Environment.development:
          _logger.i('Switched to development - enabling debug features');
          break;
        case Environment.staging:
          _logger.i('Switched to staging - limited logging');
          break;
        case Environment.production:
          _logger.i('Switched to production - minimal logging');
          break;
      }
    });
  }

  /// Example 6: Environment-specific configuration
  static Future<void> environmentSpecificConfigExample() async {
    try {
      final envInfo = await EnvironmentService.getEnvironmentInfo();
      
      // Configure behavior based on environment
      switch (envInfo.environment) {
        case Environment.development:
          // Development configuration
          _logger.i('Development mode: enabling verbose logging');
          // Enable detailed error reporting
          // Allow insecure connections
          // Enable debug UI
          break;
          
        case Environment.staging:
          // Staging configuration
          _logger.i('Staging mode: limited debugging');
          // Moderate logging level
          // Some debug features enabled
          // Test data allowed
          break;
          
        case Environment.production:
          // Production configuration
          _logger.i('Production mode: optimized for performance');
          // Minimal logging
          // Error reporting to crash analytics
          // No debug features
          // Performance optimizations
          break;
      }
      
      // Environment-specific API timeouts
      final timeout = envInfo.isDevelopment 
          ? const Duration(seconds: 60)  // Longer timeout for development
          : const Duration(seconds: 30); // Shorter timeout for production
      
      _logger.i('API timeout set to: ${timeout.inSeconds} seconds');
      
    } catch (e) {
      _logger.e('Environment configuration failed: $e');
    }
  }

  /// Example 7: Auto-configuration and fallbacks
  static Future<void> autoConfigurationExample() async {
    try {
      // Auto-detect and configure optimal environment
      final autoEnv = await EnvironmentService.autoConfigureEnvironment();
      _logger.i('Auto-configured environment: ${autoEnv.name}');
      
      // Reset to auto-detected default if needed
      await EnvironmentService.resetToAutoDetected();
      _logger.i('Reset to auto-detected environment');
      
      // Get all available environment URLs
      final envUrls = EnvironmentService.getAllEnvironmentUrls();
      _logger.i('Available environments:');
      envUrls.forEach((env, url) {
        _logger.i('  ${env.name}: $url');
      });
      
    } catch (e) {
      _logger.e('Auto-configuration failed: $e');
    }
  }

  /// Example 8: Integration with existing GraphQL client
  static Future<void> graphQLIntegrationExample() async {
    try {
      // Environment is automatically used by GraphQL client
      final envInfo = await EnvironmentService.getEnvironmentInfo();
      
      _logger.i('GraphQL client will use:');
      _logger.i('  GraphQL URL: ${envInfo.graphqlUrl}');
      _logger.i('  WebSocket URL: ${envInfo.websocketUrl}');
      
      // Test GraphQL connection
      final isConnected = await EnvironmentService.testEnvironmentConnection();
      if (isConnected) {
        _logger.i('GraphQL server is reachable');
        // Proceed with GraphQL operations
      } else {
        _logger.w('GraphQL server is not reachable');
        // Handle offline mode or show connection error
      }
      
    } catch (e) {
      _logger.e('GraphQL integration example failed: $e');
    }
  }
}

/// Usage in Widget/Service classes
class ExampleService {
  static final Logger _logger = Logger();

  /// Example of using environment service in a regular service
  static Future<void> performEnvironmentAwareOperation() async {
    final envInfo = await EnvironmentService.getEnvironmentInfo();
    
    if (envInfo.isDevelopment) {
      _logger.d('Development: Using mock data');
      // Use mock data or test endpoints
    } else {
      _logger.i('Production: Using real API');
      // Use production endpoints
    }
  }

  /// Example of environment-aware error handling
  static void handleError(dynamic error) {
    if (kDebugMode) {
      // Development: Show detailed error
      _logger.e('Detailed error: $error');
    } else {
      // Production: Log minimal error info
      _logger.w('Operation failed');
    }
  }
}

/// Widget example showing environment indicator
// class EnvironmentIndicatorWidget extends StatelessWidget {
//   @override
//   Widget build(BuildContext context) {
//     return StreamBuilder<EnvironmentInfo>(
//       stream: EnvironmentService.environmentStream,
//       builder: (context, snapshot) {
//         if (!snapshot.hasData) return SizedBox();
//         
//         final envInfo = snapshot.data!;
//         final color = envInfo.isDevelopment 
//             ? Colors.orange 
//             : envInfo.isProduction 
//                 ? Colors.green 
//                 : Colors.blue;
//         
//         return Container(
//           padding: EdgeInsets.all(8),
//           color: color,
//           child: Text(
//             'ENV: ${envInfo.environment.name.toUpperCase()}',
//             style: TextStyle(color: Colors.white, fontSize: 12),
//           ),
//         );
//       },
//     );
//   }
// }