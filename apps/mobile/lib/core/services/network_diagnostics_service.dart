import 'dart:async';
import 'dart:io';
import 'package:logger/logger.dart';
import 'package:flutter/foundation.dart';

import '../constants/api_constants.dart';
import 'config_service.dart';

/// Network diagnostics service for troubleshooting connectivity issues
/// 
/// Provides comprehensive testing and fallback mechanisms for Android devices
/// connecting to the GraphQL server.
class NetworkDiagnosticsService {
  static final Logger _logger = Logger();
  
  /// Test multiple connection endpoints and strategies
  static Future<NetworkDiagnosticResult> runComprehensiveDiagnostics() async {
    _logger.i('🔍 Running comprehensive network diagnostics...');
    
    final results = <String, bool>{};
    final errors = <String, String>{};
    String? workingUrl;
    
    // Get current configuration
    final config = await ConfigService.getConfig();
    
    // Test endpoints to try
    final testEndpoints = _getTestEndpoints(config);
    
    for (final endpoint in testEndpoints) {
      _logger.d('🧪 Testing endpoint: ${endpoint.name} - ${endpoint.url}');
      
      try {
        final isReachable = await _testEndpoint(endpoint.url, endpoint.path);
        results[endpoint.name] = isReachable;
        
        if (isReachable && workingUrl == null) {
          workingUrl = endpoint.url;
          _logger.i('✅ Found working endpoint: ${endpoint.name}');
        }
        
      } catch (e) {
        results[endpoint.name] = false;
        errors[endpoint.name] = e.toString();
        _logger.w('❌ Endpoint ${endpoint.name} failed: $e');
      }
      
      // Small delay between tests
      await Future.delayed(const Duration(milliseconds: 500));
    }
    
    return NetworkDiagnosticResult(
      testResults: results,
      errors: errors,
      workingUrl: workingUrl,
      currentConfig: config,
      recommendations: _generateRecommendations(results, errors, config),
    );
  }
  
  /// Get list of endpoints to test based on platform and configuration
  static List<TestEndpoint> _getTestEndpoints(ConfigData config) {
    final endpoints = <TestEndpoint>[];
    
    // Current configured endpoint
    if (config.manualIPEnabled && config.manualIP != null) {
      endpoints.add(TestEndpoint(
        name: 'Current Config',
        url: config.baseUrl,
        path: '/health',
      ));
      
      // Also test GraphQL endpoint specifically
      endpoints.add(TestEndpoint(
        name: 'Current GraphQL',
        url: config.baseUrl,
        path: '/graphql',
      ));
    }
    
    // Platform-specific fallbacks
    if (Platform.isAndroid) {
      // Android emulator defaults (prioritize localhost with ADB reverse)
      endpoints.addAll([
        TestEndpoint(
          name: 'ADB Reverse',
          url: 'http://localhost:8080',
          path: '/health',
        ),
        TestEndpoint(
          name: 'ADB Reverse GraphQL',
          url: 'http://localhost:8080',
          path: '/graphql',
        ),
        TestEndpoint(
          name: 'Localhost Proxy',
          url: 'http://127.0.0.1:8080',
          path: '/health',
        ),
        TestEndpoint(
          name: 'Android Emulator (fallback)',
          url: 'http://10.0.2.2:8080',
          path: '/health',
        ),
        TestEndpoint(
          name: 'Android Emulator GraphQL (fallback)',
          url: 'http://10.0.2.2:8080',
          path: '/graphql',
        ),
      ]);
      
      // Add common local network IPs for physical devices
      final commonIPs = [
        '192.168.1.100', '192.168.1.101', '192.168.1.102',
        '192.168.0.100', '192.168.0.101', '192.168.0.102',
        '10.0.0.100', '10.0.0.101', '10.0.0.102',
      ];
      
      for (final ip in commonIPs) {
        endpoints.add(TestEndpoint(
          name: 'Local IP $ip',
          url: 'http://$ip:8080',
          path: '/health',
        ));
      }
    } else if (Platform.isIOS) {
      // iOS simulator defaults
      endpoints.addAll([
        TestEndpoint(
          name: 'iOS Simulator',
          url: 'http://localhost:8080',
          path: '/health',
        ),
        TestEndpoint(
          name: 'iOS Simulator GraphQL',
          url: 'http://localhost:8080',
          path: '/graphql',
        ),
      ]);
    }
    
    return endpoints;
  }
  
  /// Test a specific endpoint
  static Future<bool> _testEndpoint(String baseUrl, String path) async {
    try {
      final client = HttpClient();
      client.connectionTimeout = const Duration(seconds: 5);
      client.idleTimeout = const Duration(seconds: 5);
      
      final uri = Uri.parse('$baseUrl$path');
      final request = await client.getUrl(uri);
      request.headers.set('User-Agent', 'Agrinova-Mobile-Diagnostics');
      
      final response = await request.close();
      await response.drain(); // Consume response
      client.close(force: true);
      
      final isSuccess = response.statusCode >= 200 && response.statusCode < 400;
      _logger.d('📊 $baseUrl$path -> ${response.statusCode} (${isSuccess ? 'SUCCESS' : 'FAILED'})');
      
      return isSuccess;
      
    } catch (e) {
      _logger.d('❌ $baseUrl$path -> ERROR: $e');
      return false;
    }
  }
  
  /// Generate recommendations based on test results
  static List<String> _generateRecommendations(
    Map<String, bool> results,
    Map<String, String> errors,
    ConfigData config,
  ) {
    final recommendations = <String>[];
    
    // Check if any endpoint worked
    final workingEndpoints = results.entries.where((e) => e.value).map((e) => e.key).toList();
    
    if (workingEndpoints.isEmpty) {
      recommendations.addAll([
        'No server endpoints are reachable.',
        'Verify that the GraphQL server is running on port 8080.',
        'Check if your firewall is blocking the connection.',
        'Ensure your device/emulator has network connectivity.',
      ]);
      
      if (Platform.isAndroid) {
        recommendations.addAll([
          'For Android emulator: Use "adb reverse tcp:8080 tcp:8080" command.',
          'For physical Android device: Use your computer\'s local IP address.',
          'Check that the emulator can access the internet.',
        ]);
      }
    } else {
      recommendations.add('Found working endpoints: ${workingEndpoints.join(', ')}');
      
      // If current config is not working but others are
      if (!results['Current Config']! && !results['Current GraphQL']!) {
        recommendations.add('Your current configuration is not working. Consider updating to a working endpoint.');
      }
    }
    
    // Platform-specific recommendations
    if (Platform.isAndroid) {
      if (config.manualIP == 'localhost') {
        recommendations.add('Using Android emulator configuration (localhost with ADB reverse).');
      } else if (config.manualIP == '10.0.2.2') {
        recommendations.add('Using Android emulator fallback configuration (10.0.2.2).');
      } else {
        recommendations.add('Consider trying localhost with ADB reverse or 10.0.2.2 if using emulator.');
      }
    }
    
    // Connection error analysis
    final connectionRefusedErrors = errors.values.where((e) => 
        e.contains('Connection refused') || 
        e.contains('ECONNREFUSED') ||
        e.contains('SocketException')).length;
        
    if (connectionRefusedErrors > 0) {
      recommendations.addAll([
        'Connection refused errors detected. Server may not be running.',
        'Verify GraphQL server is started and listening on port 8080.',
        'Check server logs for any startup errors.',
      ]);
    }
    
    return recommendations;
  }
  
  /// Quick connectivity test for the current configuration
  static Future<bool> quickConnectivityTest() async {
    try {
      final config = await ConfigService.getConfig();
      
      if (!config.manualIPEnabled || config.manualIP == null) {
        return false;
      }
      
      return await _testEndpoint(config.baseUrl, '/health');
    } catch (e) {
      _logger.e('Quick connectivity test failed: $e');
      return false;
    }
  }
  
  /// Auto-configure based on successful endpoint discovery
  static Future<bool> autoConfigureFromDiagnostics() async {
    try {
      _logger.i('🔧 Auto-configuring from diagnostics...');
      
      final diagnostics = await runComprehensiveDiagnostics();
      
      if (diagnostics.workingUrl != null) {
        final uri = Uri.parse(diagnostics.workingUrl!);
        final ip = uri.host;
        final port = uri.port;
        
        await ConfigService.setManualIP(ip, enabled: true);
        await ConfigService.setAPIPort(port);
        
        _logger.i('✅ Auto-configured to working endpoint: $ip:$port');
        return true;
      }
      
      _logger.w('❌ No working endpoints found for auto-configuration');
      return false;
      
    } catch (e) {
      _logger.e('Auto-configuration failed: $e');
      return false;
    }
  }
}

/// Test endpoint configuration
class TestEndpoint {
  final String name;
  final String url;
  final String path;
  
  const TestEndpoint({
    required this.name,
    required this.url,
    required this.path,
  });
}

/// Network diagnostic result
class NetworkDiagnosticResult {
  final Map<String, bool> testResults;
  final Map<String, String> errors;
  final String? workingUrl;
  final ConfigData currentConfig;
  final List<String> recommendations;
  
  const NetworkDiagnosticResult({
    required this.testResults,
    required this.errors,
    this.workingUrl,
    required this.currentConfig,
    required this.recommendations,
  });
  
  bool get hasWorkingEndpoint => workingUrl != null;
  
  int get successfulTests => testResults.values.where((v) => v).length;
  
  int get totalTests => testResults.length;
  
  double get successRate => totalTests > 0 ? successfulTests / totalTests : 0.0;
  
  @override
  String toString() {
    return 'NetworkDiagnosticResult('
        'success: $successfulTests/$totalTests, '
        'workingUrl: $workingUrl, '
        'hasErrors: ${errors.isNotEmpty}'
        ')';
  }
}