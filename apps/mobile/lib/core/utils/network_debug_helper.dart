import 'dart:io';
import 'package:dio/dio.dart';
import 'package:connectivity_plus/connectivity_plus.dart';

import '../network/dio_client.dart'; // Minimal REST client for network debugging
import '../services/jwt_storage_service.dart';
import '../constants/api_constants.dart';
import '../models/jwt_models.dart';

/// Network debugging and configuration helper for Flutter mobile app
class NetworkDebugHelper {
  static final Logger _logger = Logger();
  
  /// Test connectivity to different server configurations
  static Future<Map<String, dynamic>> testConnectivity() async {
    final results = <String, dynamic>{};
    
    try {
      _logger.i('🔍 Starting network connectivity tests...');
      
      // Test current configuration
      results['currentConfig'] = await _testCurrentConfig();
      
      // Test common configurations
      results['androidEmulator'] = await _testUrl('http://10.0.2.2:3001');
      results['iOSSimulator'] = await _testUrl('http://localhost:3001');
      results['commonIPs'] = await _testCommonIPs();
      
      // Platform detection
      results['platform'] = Platform.operatingSystem;
      results['isAndroid'] = Platform.isAndroid;
      results['isIOS'] = Platform.isIOS;
      
      _logger.i('✅ Network connectivity tests completed');
      return results;
    } catch (e) {
      _logger.e('❌ Network connectivity tests failed: $e');
      results['error'] = e.toString();
      return results;
    }
  }
  
  /// Test current configuration
  static Future<Map<String, dynamic>> _testCurrentConfig() async {
    try {
      final config = await ConfigService.getConfig();
      final testResult = await _testUrl(config.baseUrl);
      
      return {
        'baseUrl': config.baseUrl,
        'manualIPEnabled': config.manualIPEnabled,
        'manualIP': config.manualIP,
        'environment': config.environment.name,
        'connectivity': testResult,
      };
    } catch (e) {
      return {
        'error': e.toString(),
        'connectivity': false,
      };
    }
  }
  
  /// Test specific URL
  static Future<bool> _testUrl(String baseUrl) async {
    try {
      final dio = Dio();
      dio.options.connectTimeout = const Duration(seconds: 5);
      dio.options.receiveTimeout = const Duration(seconds: 5);
      
      // Test health endpoint
      final response = await dio.get('$baseUrl/health');
      return response.statusCode == 200;
    } catch (e) {
      _logger.d('❌ Connection test failed for $baseUrl: $e');
      return false;
    }
  }
  
  /// Test common IP addresses
  static Future<Map<String, bool>> _testCommonIPs() async {
    final commonIPs = [
      '192.168.1.100:3001',
      '192.168.0.100:3001', 
      '10.0.0.100:3001',
      '127.0.0.1:3001',
    ];
    
    final results = <String, bool>{};
    
    for (final ip in commonIPs) {
      try {
        results[ip] = await _testUrl('http://$ip');
      } catch (e) {
        results[ip] = false;
      }
    }
    
    return results;
  }
  
  /// Auto-configure based on platform and connectivity tests
  static Future<bool> autoConfigureNetwork() async {
    try {
      _logger.i('🔄 Auto-configuring network settings...');
      
      // Test current configuration first
      final config = await ConfigService.getConfig();
      if (await _testUrl(config.baseUrl)) {
        _logger.i('✅ Current configuration is working: ${config.baseUrl}');
        return true;
      }
      
      // Try platform-specific defaults
      if (Platform.isAndroid) {
        _logger.i('📱 Android detected, testing emulator configuration...');
        if (await _testUrl('http://10.0.2.2:3001')) {
          await ConfigService.useAndroidEmulator();
          _logger.i('✅ Android emulator configuration successful');
          return true;
        }
      } else if (Platform.isIOS) {
        _logger.i('📱 iOS detected, testing simulator configuration...');
        if (await _testUrl('http://localhost:3001')) {
          await ConfigService.useIOSSimulator();
          _logger.i('✅ iOS simulator configuration successful');
          return true;
        }
      }
      
      // Try common IP addresses
      final commonIPs = [
        '192.168.1.100',
        '192.168.0.100',
        '10.0.0.100',
        '127.0.0.1',
      ];
      
      for (final ip in commonIPs) {
        final testUrl = 'http://$ip:3001';
        if (await _testUrl(testUrl)) {
          await ConfigService.useManualIP(ip);
          _logger.i('✅ Manual IP configuration successful: $ip');
          return true;
        }
      }
      
      _logger.w('❌ Auto-configuration failed - no working server found');
      return false;
    } catch (e) {
      _logger.e('❌ Auto-configure network failed: $e');
      return false;
    }
  }
  
  /// Test authentication endpoint specifically
  static Future<Map<String, dynamic>> testAuthEndpoint() async {
    try {
      _logger.i('🔍 Testing authentication endpoint...');
      
      final config = await ConfigService.getConfig();
      final authUrl = '${config.baseUrl}/auth/login';
      
      final dio = Dio();
      dio.options.connectTimeout = const Duration(seconds: 10);
      dio.options.receiveTimeout = const Duration(seconds: 10);
      
      // Test with invalid credentials to check if endpoint exists
      final response = await dio.post<Map<String, dynamic>>(
        authUrl,
        data: {'username': 'test', 'password': 'test123456'},
        options: Options(
          headers: {
            'Content-Type': 'application/json',
            'x-platform': 'ANDROID',
            'User-Agent': 'Agrinova-Mobile/1.0.0 (Flutter Test)',
          },
        ),
      );
      
      return {
        'url': authUrl,
        'accessible': true,
        'statusCode': response.statusCode,
        'responseType': response.data?.runtimeType.toString(),
        'hasError': response.data?.containsKey('error') ?? false,
        'message': response.data?['message']?.toString(),
      };
    } catch (e) {
      if (e is DioError) {
        return {
          'url': '${(await ConfigService.getConfig()).baseUrl}/auth/login',
          'accessible': e.response != null,
          'statusCode': e.response?.statusCode,
          'errorType': e.type.toString(),
          'errorMessage': e.message,
          'responseData': e.response?.data?.toString(),
        };
      }
      
      return {
        'accessible': false,
        'error': e.toString(),
      };
    }
  }
  
  /// Test full authentication flow with enhanced logging
  static Future<Map<String, dynamic>> testAuthFlow(
    String username, 
    String password,
  ) async {
    final debugInfo = <String, dynamic>{};
    
    try {
      _logger.i('🚀 Starting full authentication flow test...');
      
      // Step 1: Test network connectivity
      debugInfo['step1_connectivity'] = await testAuthEndpoint();
      
      // Step 2: Test configuration
      final config = await ConfigService.getConfig();
      debugInfo['step2_config'] = {
        'baseUrl': config.baseUrl,
        'environment': config.environment.name,
        'manualIPEnabled': config.manualIPEnabled,
        'manualIP': config.manualIP,
      };
      
      // Step 3: Initialize services (mock)
      debugInfo['step3_services'] = {
        'configService': 'initialized',
        'apiConstants': ApiConstants.baseUrl,
        'platform': Platform.operatingSystem,
      };
      
      // Step 4: Create test request
      final authUrl = '${config.baseUrl}/auth/login';
      final dio = Dio();
      dio.options.connectTimeout = const Duration(seconds: 10);
      dio.options.receiveTimeout = const Duration(seconds: 10);
      
      final requestData = {
        'username': username,
        'password': password,
        'deviceId': 'flutter-test-device-123',
        'deviceFingerprint': 'flutter-test-fp-456',
      };
      
      debugInfo['step4_request'] = {
        'url': authUrl,
        'data': requestData,
        'headers': {
          'Content-Type': 'application/json',
          'x-platform': 'ANDROID',
          'User-Agent': 'Agrinova-Mobile/1.0.0 (Flutter Test)',
        },
      };
      
      // Step 5: Make actual request
      final response = await dio.post<Map<String, dynamic>>(
        authUrl,
        data: requestData,
        options: Options(
          headers: {
            'Content-Type': 'application/json',
            'x-platform': 'ANDROID',
            'User-Agent': 'Agrinova-Mobile/1.0.0 (Flutter Test)',
          },
        ),
      );
      
      debugInfo['step5_response'] = {
        'statusCode': response.statusCode,
        'successful': response.statusCode == 200,
        'hasAccessToken': response.data?.containsKey('accessToken') ?? false,
        'hasUser': response.data?.containsKey('user') ?? false,
        'userRole': response.data?['user']?['role']?.toString(),
        'responseKeys': response.data?.keys.toList(),
      };
      
      debugInfo['overallResult'] = 'SUCCESS';
      _logger.i('✅ Authentication flow test completed successfully');
      
    } catch (e) {
      if (e is DioError) {
        debugInfo['step5_response'] = {
          'statusCode': e.response?.statusCode,
          'successful': false,
          'errorType': e.type.toString(),
          'errorMessage': e.message,
          'responseData': e.response?.data?.toString(),
        };
      } else {
        debugInfo['error'] = {
          'type': e.runtimeType.toString(),
          'message': e.toString(),
        };
      }
      
      debugInfo['overallResult'] = 'FAILED';
      _logger.e('❌ Authentication flow test failed');
    }
    
    return debugInfo;
  }
  
  /// Get comprehensive debug information
  static Future<Map<String, dynamic>> getDebugInfo() async {
    final debugInfo = <String, dynamic>{};
    
    try {
      // Platform information
      debugInfo['platform'] = {
        'operatingSystem': Platform.operatingSystem,
        'version': Platform.operatingSystemVersion,
        'isAndroid': Platform.isAndroid,
        'isIOS': Platform.isIOS,
        'localHostname': Platform.localHostname,
        'environment': Platform.environment,
      };
      
      // Configuration
      final config = await ConfigService.getConfig();
      debugInfo['configuration'] = {
        'baseUrl': config.baseUrl,
        'environment': config.environment.name,
        'manualIPEnabled': config.manualIPEnabled,
        'manualIP': config.manualIP,
        'apiPort': config.apiPort,
        'isOnline': config.isOnline,
      };
      
      // API Constants
      debugInfo['apiConstants'] = {
        'baseUrl': ApiConstants.baseUrl,
        'defaultDevUrl': ApiConstants.defaultDevUrl,
        'defaultDevUrlLocalhost': ApiConstants.defaultDevUrlLocalhost,
        'unifiedLoginPath': ApiConstants.unifiedLoginPath,
        'platformHeader': ApiConstants.platformHeader,
        'androidPlatform': ApiConstants.androidPlatform,
      };
      
      // Connectivity tests
      debugInfo['connectivityTests'] = await testConnectivity();
      
      // Auth endpoint test
      debugInfo['authEndpointTest'] = await testAuthEndpoint();
      
      return debugInfo;
    } catch (e) {
      debugInfo['error'] = e.toString();
      return debugInfo;
    }
  }
}