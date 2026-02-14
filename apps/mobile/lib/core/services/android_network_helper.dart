import 'dart:io';
import 'package:logger/logger.dart';
import 'package:device_info_plus/device_info_plus.dart';

import 'config_service.dart';
import 'network_diagnostics_service.dart';

/// Android-specific network configuration helper
/// 
/// Provides specialized configuration assistance for Android devices,
/// particularly for emulator vs physical device scenarios.
class AndroidNetworkHelper {
  static final Logger _logger = Logger();
  
  /// Auto-configure for Android based on device type and network environment
  static Future<bool> autoConfigureForAndroid() async {
    if (!Platform.isAndroid) {
      _logger.w('autoConfigureForAndroid called on non-Android platform');
      return false;
    }
    
    try {
      _logger.i('🤖 Starting Android auto-configuration...');
      
      // Detect if running on emulator or physical device
      final isEmulator = await _isRunningOnEmulator();
      
      if (isEmulator) {
        return await _configureForEmulator();
      } else {
        return await _configureForPhysicalDevice();
      }
      
    } catch (e) {
      _logger.e('Android auto-configuration failed: $e');
      return false;
    }
  }
  
  /// Check if running on Android emulator
  static Future<bool> _isRunningOnEmulator() async {
    try {
      final deviceInfo = DeviceInfoPlugin();
      final androidInfo = await deviceInfo.androidInfo;
      
      // Multiple checks to detect emulator
      final isEmulator = androidInfo.isPhysicalDevice == false ||
                        androidInfo.fingerprint.contains('generic') ||
                        androidInfo.hardware.contains('goldfish') ||
                        androidInfo.hardware.contains('ranchu') ||
                        androidInfo.model.contains('Emulator') ||
                        androidInfo.model.contains('Android SDK') ||
                        androidInfo.brand.contains('generic') ||
                        androidInfo.device.contains('generic') ||
                        androidInfo.product.contains('sdk') ||
                        androidInfo.board.contains('goldfish');
      
      _logger.i('Device detection: ${isEmulator ? 'Emulator' : 'Physical Device'}');
      _logger.d('Device details: ${androidInfo.model}, ${androidInfo.brand}, ${androidInfo.hardware}');
      
      return isEmulator;
    } catch (e) {
      _logger.e('Failed to detect device type: $e');
      // Fallback: assume emulator if detection fails
      return true;
    }
  }
  
  /// Configure for Android emulator
  static Future<bool> _configureForEmulator() async {
    _logger.i('📱 Configuring for Android emulator...');
    
    // Try emulator-specific URLs (prioritize localhost with ADB reverse)
    final emulatorUrls = [
      'http://localhost:8080',    // Direct localhost (ADB reverse)
      'http://127.0.0.1:8080',    // Localhost proxy
      'http://10.0.2.2:8080',     // Standard emulator host mapping (fallback)
    ];
    
    for (final url in emulatorUrls) {
      try {
        _logger.d('Testing emulator URL: $url');
        
        if (await _testUrl(url)) {
          final uri = Uri.parse(url);
          await ConfigService.setManualIP(uri.host, enabled: true);
          await ConfigService.setAPIPort(uri.port);
          
          _logger.i('✅ Emulator configuration successful: $url');
          return true;
        }
      } catch (e) {
        _logger.d('Emulator URL $url failed: $e');
      }
    }
    
    _logger.w('❌ No working emulator URLs found');
    
    // Show helpful instructions
    _logger.w('💡 Emulator setup instructions:');
    _logger.w('   1. Ensure GraphQL server is running on host port 8080');
    _logger.w('   2. Run: adb reverse tcp:8080 tcp:8080 (for localhost access)');
    _logger.w('   3. Fallback: use 10.0.2.2:8080 or your host IP address manually');
    
    return false;
  }
  
  /// Configure for physical Android device
  static Future<bool> _configureForPhysicalDevice() async {
    _logger.i('📱 Configuring for physical Android device...');
    
    // Try to discover host IP on local network
    final possibleIPs = await _discoverPossibleHostIPs();
    
    for (final ip in possibleIPs) {
      try {
        final url = 'http://$ip:8080';
        _logger.d('Testing physical device URL: $url');
        
        if (await _testUrl(url)) {
          await ConfigService.setManualIP(ip, enabled: true);
          await ConfigService.setAPIPort(8080);
          
          _logger.i('✅ Physical device configuration successful: $url');
          return true;
        }
      } catch (e) {
        _logger.d('Physical device IP $ip failed: $e');
      }
    }
    
    _logger.w('❌ No working physical device IPs found');
    
    // Show helpful instructions
    _logger.w('💡 Physical device setup instructions:');
    _logger.w('   1. Connect device and computer to same WiFi network');
    _logger.w('   2. Find your computer\'s IP address (ipconfig/ifconfig)');
    _logger.w('   3. Enter IP manually in Network Settings');
    _logger.w('   4. Ensure firewall allows port 8080');
    
    return false;
  }
  
  /// Discover possible host IP addresses for physical device
  static Future<List<String>> _discoverPossibleHostIPs() async {
    final possibleIPs = <String>[];
    
    // Common local network ranges
    final networkRanges = [
      '192.168.1.',   // Most common home router range
      '192.168.0.',   // Alternative home router range
      '10.0.0.',      // Some routers/corporate networks
      '172.16.0.',    // Corporate networks
    ];
    
    // Try common host addresses in each range
    final commonHosts = [100, 101, 102, 103, 104, 105, 1, 2, 3, 4, 5];
    
    for (final range in networkRanges) {
      for (final host in commonHosts) {
        possibleIPs.add('$range$host');
      }
    }
    
    // Also try to get actual network interfaces
    try {
      final interfaces = await NetworkInterface.list();
      for (final interface in interfaces) {
        for (final addr in interface.addresses) {
          if (addr.type == InternetAddressType.IPv4 && !addr.isLoopback) {
            final ip = addr.address;
            if (!possibleIPs.contains(ip)) {
              possibleIPs.insert(0, ip); // Prioritize actual network IPs
            }
          }
        }
      }
    } catch (e) {
      _logger.d('Failed to get network interfaces: $e');
    }
    
    _logger.d('Discovered ${possibleIPs.length} possible host IPs');
    return possibleIPs;
  }
  
  /// Test a specific URL for server connectivity
  static Future<bool> _testUrl(String url) async {
    try {
      final client = HttpClient();
      client.connectionTimeout = const Duration(seconds: 3);
      
      final uri = Uri.parse('$url/health');
      final request = await client.getUrl(uri);
      final response = await request.close();
      
      await response.drain();
      client.close(force: true);
      
      final success = response.statusCode >= 200 && response.statusCode < 400;
      _logger.d('URL $url health check: ${success ? 'PASS' : 'FAIL'} (${response.statusCode})');
      
      return success;
    } catch (e) {
      _logger.d('URL $url test failed: $e');
      return false;
    }
  }
  
  /// Get Android-specific troubleshooting steps
  static List<String> getTroubleshootingSteps() {
    return [
      'Verify GraphQL server is running on port 8080',
      'For emulator: Run "adb reverse tcp:8080 tcp:8080"',
      'For physical device: Use computer\'s local IP address',
      'Check firewall settings on computer',
      'Ensure device and computer are on same WiFi network',
      'Try manual IP configuration in Network Settings',
      'Restart the app after changing network settings',
    ];
  }
  
  /// Show platform-specific setup instructions
  static void showSetupInstructions() {
    _logger.i('🔧 Android Setup Instructions:');
    _logger.i('');
    _logger.i('FOR ANDROID EMULATOR:');
    _logger.i('1. Start your GraphQL server on host port 8080');
    _logger.i('2. Open terminal/command prompt');
    _logger.i('3. Run: adb reverse tcp:8080 tcp:8080');
    _logger.i('4. App should automatically use localhost:8080');
    _logger.i('');
    _logger.i('FOR PHYSICAL ANDROID DEVICE:');
    _logger.i('1. Connect device and computer to same WiFi');
    _logger.i('2. Find computer IP: ipconfig (Windows) or ifconfig (Mac/Linux)');
    _logger.i('3. Open app Settings > Network Settings');
    _logger.i('4. Enter computer IP address (e.g., 192.168.1.100)');
    _logger.i('5. Port should be 8080');
    _logger.i('6. Tap "Test Connection" to verify');
    _logger.i('');
    _logger.i('TROUBLESHOOTING:');
    _logger.i('- Ensure firewall allows port 8080');
    _logger.i('- Try disabling VPN on device/computer');
    _logger.i('- Check if server is accessible from browser');
    _logger.i('- Use Network Diagnostics in app for auto-discovery');
  }
}