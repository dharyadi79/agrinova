import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:logger/logger.dart';
import 'package:flutter/foundation.dart';

import '../constants/api_constants.dart';
import 'config_service.dart';

/// WSL2 Connectivity Service
/// Handles connection testing and auto-configuration for WSL2 GraphQL server
class WSL2ConnectivityService {
  static final Logger _logger = Logger();
  static final List<String> _testUrls = ApiConstants.wsl2FallbackUrls;
  
  /// Test connectivity to WSL2 GraphQL server with multiple fallback methods
  static Future<WSL2ConnectivityResult> testWSL2Connectivity({
    Duration timeout = const Duration(seconds: 10),
  }) async {
    _logger.i('🔍 Testing WSL2 connectivity with ${_testUrls.length} methods...');
    
    final testResults = <WSL2ConnectionTest>[];
    String? workingUrl;
    
    for (int i = 0; i < _testUrls.length; i++) {
      final url = _testUrls[i];
      final testResult = await _testSingleConnection(url, timeout);
      testResults.add(testResult);
      
      if (testResult.isSuccessful && workingUrl == null) {
        workingUrl = url;
        _logger.i('✅ Found working WSL2 connection: $url');
      }
    }
    
    final result = WSL2ConnectivityResult(
      isAnyConnectionWorking: workingUrl != null,
      workingUrl: workingUrl,
      testResults: testResults,
      recommendedUrl: _getRecommendedUrl(testResults),
      troubleshootingSteps: _generateTroubleshootingSteps(testResults),
    );
    
    _logConnectivitySummary(result);
    return result;
  }
  
  /// Test a single connection URL
  static Future<WSL2ConnectionTest> _testSingleConnection(
    String url, 
    Duration timeout,
  ) async {
    final stopwatch = Stopwatch()..start();
    
    try {
      _logger.d('🧪 Testing WSL2 connection: $url');
      
      final client = HttpClient();
      client.connectionTimeout = timeout;
      
      // Test multiple endpoints to verify GraphQL server
      final endpoints = [
        '$url/health',    // Health check endpoint
        '$url/graphql',   // GraphQL endpoint (should return 405 or 422)
      ];
      
      for (final endpoint in endpoints) {
        try {
          final uri = Uri.parse(endpoint);
          final request = await client.getUrl(uri);
          final response = await request.close();
          
          stopwatch.stop();
          client.close();
          
          final isHealthy = _isHealthyResponse(response.statusCode, endpoint);
          
          return WSL2ConnectionTest(
            url: url,
            endpoint: endpoint,
            isSuccessful: isHealthy,
            statusCode: response.statusCode,
            responseTime: stopwatch.elapsedMilliseconds,
            errorMessage: null,
            connectionMethod: _getConnectionMethod(url),
          );
        } catch (e) {
          continue; // Try next endpoint
        }
      }
      
      // If we get here, all endpoints failed
      stopwatch.stop();
      return WSL2ConnectionTest(
        url: url,
        endpoint: '$url/health',
        isSuccessful: false,
        statusCode: null,
        responseTime: stopwatch.elapsedMilliseconds,
        errorMessage: 'All endpoints failed',
        connectionMethod: _getConnectionMethod(url),
      );
      
    } catch (e) {
      stopwatch.stop();
      return WSL2ConnectionTest(
        url: url,
        endpoint: '$url/health',
        isSuccessful: false,
        statusCode: null,
        responseTime: stopwatch.elapsedMilliseconds,
        errorMessage: e.toString(),
        connectionMethod: _getConnectionMethod(url),
      );
    }
  }
  
  /// Check if HTTP response indicates a healthy server
  static bool _isHealthyResponse(int statusCode, String endpoint) {
    if (endpoint.contains('/health')) {
      // Health endpoint should return 200
      return statusCode == 200;
    } else if (endpoint.contains('/graphql')) {
      // GraphQL endpoint should return 405 (Method Not Allowed) or 422 (for GET requests)
      return statusCode == 405 || statusCode == 422 || statusCode == 400;
    }
    return false;
  }
  
  /// Get connection method description based on URL
  static String _getConnectionMethod(String url) {
    if (url.contains('localhost')) {
      return 'ADB Reverse Proxy';
    } else if (url.contains('10.0.2.2')) {
      return 'Android Emulator';
    } else if (url.contains('172.27.151.93')) {
      return 'Direct WSL2 IP';
    } else {
      return 'Manual Configuration';
    }
  }
  
  /// Get recommended URL based on test results
  static String? _getRecommendedUrl(List<WSL2ConnectionTest> testResults) {
    // Find the first successful connection (they're ordered by preference)
    for (final test in testResults) {
      if (test.isSuccessful) {
        return test.url;
      }
    }
    
    // If no connections work, recommend localhost (ADB reverse proxy)
    return ApiConstants.wsl2FallbackUrls.first;
  }
  
  /// Generate troubleshooting steps based on test results
  static List<String> _generateTroubleshootingSteps(List<WSL2ConnectionTest> testResults) {
    final steps = <String>[];
    
    // Check if any connections worked
    final workingConnections = testResults.where((test) => test.isSuccessful).toList();
    final failedConnections = testResults.where((test) => !test.isSuccessful).toList();
    
    if (workingConnections.isEmpty) {
      // No connections working - provide comprehensive troubleshooting
      steps.addAll([
        '🔧 WSL2 Server Setup:',
        '  • Verify GraphQL server is running: cd apps/golang && make dev',
        '  • Check server is accessible: curl http://localhost:8080/health',
        '  • Ensure server binds to all interfaces (0.0.0.0:8080)',
        '',
        '📱 Android Device Setup:',
        '  • Connect device via USB and enable debugging',
        '  • Set up ADB reverse proxy: adb reverse tcp:8080 tcp:8080',
        '  • Verify ADB connection: adb devices',
        '',
        '🌐 Network Configuration:',
        '  • Copy .wslconfig to Windows user directory: %USERPROFILE%\\.wslconfig',
        '  • Restart WSL2: wsl --shutdown (from Windows)',
        '  • Check Windows firewall allows WSL2 connections',
        '',
        '🔍 Advanced Troubleshooting:',
        '  • Run connectivity setup script: ./setup-android-connectivity.sh',
        '  • Test from Windows: curl http://172.27.151.93:8080/health',
        '  • Check WSL2 IP: ip addr show eth0',
      ]);
    } else {
      // Some connections working - provide specific guidance
      final workingMethod = workingConnections.first.connectionMethod;
      steps.addAll([
        '✅ Connection working via: $workingMethod',
        '🔧 To ensure consistent connectivity:',
      ]);
      
      if (workingMethod == 'ADB Reverse Proxy') {
        steps.addAll([
          '  • Your ADB reverse proxy is working correctly',
          '  • Ensure this setup persists: adb reverse tcp:8080 tcp:8080',
          '  • This is the most reliable method for physical devices',
        ]);
      } else if (workingMethod == 'Direct WSL2 IP') {
        steps.addAll([
          '  • Direct WSL2 IP connection is working',
          '  • Consider setting up ADB reverse proxy for better reliability',
          '  • Run: adb reverse tcp:8080 tcp:8080',
        ]);
      }
    }
    
    // Add specific error-based troubleshooting
    for (final test in failedConnections) {
      if (test.errorMessage?.contains('Connection refused') == true) {
        steps.add('  • GraphQL server may not be running on ${test.url}');
      } else if (test.errorMessage?.contains('No route to host') == true) {
        steps.add('  • Network routing issue to ${test.url}');
      } else if (test.errorMessage?.contains('Connection timed out') == true) {
        steps.add('  • Network timeout to ${test.url} - check firewall/network');
      }
    }
    
    return steps;
  }
  
  /// Log connectivity test summary
  static void _logConnectivitySummary(WSL2ConnectivityResult result) {
    _logger.i('📊 WSL2 Connectivity Test Summary:');
    _logger.i('   Working: ${result.isAnyConnectionWorking ? "Yes" : "No"}');
    if (result.workingUrl != null) {
      _logger.i('   Best URL: ${result.workingUrl}');
    }
    _logger.i('   Recommended: ${result.recommendedUrl}');
    
    for (final test in result.testResults) {
      final status = test.isSuccessful ? '✅' : '❌';
      final time = test.responseTime != null ? '(${test.responseTime}ms)' : '';
      _logger.d('   $status ${test.connectionMethod}: ${test.url} $time');
      if (!test.isSuccessful && test.errorMessage != null) {
        _logger.d('      Error: ${test.errorMessage}');
      }
    }
  }
  
  /// Auto-configure Flutter app to use the best working WSL2 connection
  static Future<bool> autoConfigureBestConnection() async {
    try {
      _logger.i('🤖 Auto-configuring best WSL2 connection...');
      
      final connectivityResult = await testWSL2Connectivity();
      
      if (!connectivityResult.isAnyConnectionWorking) {
        _logger.w('❌ No working WSL2 connections found - cannot auto-configure');
        return false;
      }
      
      final bestUrl = connectivityResult.workingUrl!;
      final uri = Uri.parse(bestUrl);
      
      // Configure the app to use the best working connection
      await ConfigService.setManualIP(uri.host, enabled: true);
      await ConfigService.setAPIPort(uri.port);
      
      _logger.i('✅ Auto-configured to use: ${uri.host}:${uri.port}');
      _logger.i('   Method: ${_getConnectionMethod(bestUrl)}');
      
      return true;
      
    } catch (e) {
      _logger.e('❌ Auto-configuration failed: $e');
      return false;
    }
  }
  
  /// Run comprehensive WSL2 diagnostics and provide detailed report
  static Future<WSL2DiagnosticReport> runComprehensiveDiagnostics() async {
    _logger.i('🔍 Running comprehensive WSL2 diagnostics...');
    
    final diagnosticData = <String, dynamic>{};
    
    // 1. Test connectivity
    final connectivityResult = await testWSL2Connectivity();
    diagnosticData['connectivity'] = connectivityResult.toMap();
    
    // 2. Check ADB status
    final adbStatus = await _checkADBStatus();
    diagnosticData['adb'] = adbStatus;
    
    // 3. Check current configuration
    final currentConfig = await ConfigService.getStatus();
    diagnosticData['currentConfig'] = currentConfig;
    
    // 4. Platform information
    diagnosticData['platform'] = {
      'isAndroid': Platform.isAndroid,
      'isIOS': Platform.isIOS,
      'operatingSystem': Platform.operatingSystem,
      'isDebugMode': kDebugMode,
    };
    
    // 5. Environment information
    diagnosticData['environment'] = ApiConstants.getEnvironmentInfo();
    
    // 6. Generate recommendations
    final recommendations = _generateRecommendations(connectivityResult, adbStatus, currentConfig);
    diagnosticData['recommendations'] = recommendations;
    
    final report = WSL2DiagnosticReport(
      timestamp: DateTime.now(),
      isHealthy: connectivityResult.isAnyConnectionWorking,
      summary: _generateDiagnosticSummary(connectivityResult, adbStatus),
      diagnosticData: diagnosticData,
      recommendations: recommendations,
    );
    
    _logDiagnosticReport(report);
    return report;
  }
  
  /// Check ADB status and reverse proxy setup
  static Future<Map<String, dynamic>> _checkADBStatus() async {
    try {
      // Note: In a real Flutter app, you'd need to use platform channels
      // to check ADB status from native Android/iOS code
      // This is a simplified version for demonstration
      
      return {
        'isADBAvailable': Platform.isAndroid, // Simplified check
        'reverseProxyExpected': Platform.isAndroid,
        'setupCommand': 'adb reverse tcp:8080 tcp:8080',
        'note': 'ADB status check requires platform channels in production',
      };
    } catch (e) {
      return {
        'error': e.toString(),
        'isADBAvailable': false,
      };
    }
  }
  
  /// Generate recommendations based on diagnostic results
  static List<String> _generateRecommendations(
    WSL2ConnectivityResult connectivity,
    Map<String, dynamic> adbStatus,
    Map<String, dynamic> currentConfig,
  ) {
    final recommendations = <String>[];
    
    if (!connectivity.isAnyConnectionWorking) {
      recommendations.addAll([
        '🚨 CRITICAL: No WSL2 connections working',
        '1. Start GraphQL server: cd apps/golang && make dev',
        '2. Set up ADB reverse proxy: adb reverse tcp:8080 tcp:8080',
        '3. Copy .wslconfig to %USERPROFILE% and restart WSL2',
        '4. Run setup script: ./setup-android-connectivity.sh',
      ]);
    } else {
      final workingMethod = _getConnectionMethod(connectivity.workingUrl!);
      
      if (workingMethod != 'ADB Reverse Proxy' && Platform.isAndroid) {
        recommendations.addAll([
          '⚠️  Consider setting up ADB reverse proxy for better reliability',
          'Run: adb reverse tcp:8080 tcp:8080',
          'This provides the most stable connection for physical devices',
        ]);
      } else {
        recommendations.add('✅ Connection setup is optimal');
      }
    }
    
    // Configuration-specific recommendations
    if (currentConfig['configMode'] == 'environment_based') {
      recommendations.add('💡 Consider using manual IP configuration for more control');
    }
    
    return recommendations;
  }
  
  /// Generate diagnostic summary
  static String _generateDiagnosticSummary(
    WSL2ConnectivityResult connectivity,
    Map<String, dynamic> adbStatus,
  ) {
    if (connectivity.isAnyConnectionWorking) {
      final method = _getConnectionMethod(connectivity.workingUrl!);
      return 'WSL2 connectivity is working via $method';
    } else {
      return 'WSL2 connectivity issues detected - troubleshooting required';
    }
  }
  
  /// Log diagnostic report
  static void _logDiagnosticReport(WSL2DiagnosticReport report) {
    _logger.i('📋 WSL2 Diagnostic Report (${report.timestamp})');
    _logger.i('   Status: ${report.isHealthy ? "Healthy" : "Issues Detected"}');
    _logger.i('   Summary: ${report.summary}');
    
    if (report.recommendations.isNotEmpty) {
      _logger.i('   Recommendations:');
      for (final rec in report.recommendations) {
        _logger.i('     • $rec');
      }
    }
  }
}

/// WSL2 connectivity test result for a single URL
class WSL2ConnectionTest {
  final String url;
  final String endpoint;
  final bool isSuccessful;
  final int? statusCode;
  final int? responseTime;
  final String? errorMessage;
  final String connectionMethod;

  const WSL2ConnectionTest({
    required this.url,
    required this.endpoint,
    required this.isSuccessful,
    this.statusCode,
    this.responseTime,
    this.errorMessage,
    required this.connectionMethod,
  });

  Map<String, dynamic> toMap() {
    return {
      'url': url,
      'endpoint': endpoint,
      'isSuccessful': isSuccessful,
      'statusCode': statusCode,
      'responseTime': responseTime,
      'errorMessage': errorMessage,
      'connectionMethod': connectionMethod,
    };
  }
}

/// Overall WSL2 connectivity result
class WSL2ConnectivityResult {
  final bool isAnyConnectionWorking;
  final String? workingUrl;
  final List<WSL2ConnectionTest> testResults;
  final String? recommendedUrl;
  final List<String> troubleshootingSteps;

  const WSL2ConnectivityResult({
    required this.isAnyConnectionWorking,
    this.workingUrl,
    required this.testResults,
    this.recommendedUrl,
    required this.troubleshootingSteps,
  });

  Map<String, dynamic> toMap() {
    return {
      'isAnyConnectionWorking': isAnyConnectionWorking,
      'workingUrl': workingUrl,
      'testResults': testResults.map((test) => test.toMap()).toList(),
      'recommendedUrl': recommendedUrl,
      'troubleshootingSteps': troubleshootingSteps,
    };
  }
}

/// Comprehensive WSL2 diagnostic report
class WSL2DiagnosticReport {
  final DateTime timestamp;
  final bool isHealthy;
  final String summary;
  final Map<String, dynamic> diagnosticData;
  final List<String> recommendations;

  const WSL2DiagnosticReport({
    required this.timestamp,
    required this.isHealthy,
    required this.summary,
    required this.diagnosticData,
    required this.recommendations,
  });

  Map<String, dynamic> toMap() {
    return {
      'timestamp': timestamp.toIso8601String(),
      'isHealthy': isHealthy,
      'summary': summary,
      'diagnosticData': diagnosticData,
      'recommendations': recommendations,
    };
  }
}