import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:logger/logger.dart';
import 'dart:async';
import 'dart:io';

import '../../../core/services/config_service.dart';
import '../../../core/di/dependency_injection.dart';
import '../../../core/network/dio_client.dart'; // Minimal REST client for network settings
import '../../../core/constants/api_constants.dart';

class NetworkSettingsPage extends StatefulWidget {
  const NetworkSettingsPage({Key? key}) : super(key: key);

  @override
  State<NetworkSettingsPage> createState() => _NetworkSettingsPageState();
}

class _NetworkSettingsPageState extends State<NetworkSettingsPage> {
  final Logger _logger = Logger();
  final _ipController = TextEditingController();
  final _portController = TextEditingController();
  
  ConfigData? _currentConfig;
  bool _isLoading = true;
  bool _isTestingConnection = false;
  Map<String, dynamic>? _networkStatus;
  Environment _selectedEnvironment = Environment.development;
  StreamSubscription<ConfigData>? _configSubscription;
  
  // Form validation keys
  final _formKey = GlobalKey<FormState>();

  @override
  void initState() {
    super.initState();
    _loadConfiguration();
    _setupConfigurationListener();
  }

  @override
  void dispose() {
    _ipController.dispose();
    _portController.dispose();
    _configSubscription?.cancel();
    super.dispose();
  }
  
  /// Setup real-time configuration listener
  void _setupConfigurationListener() {
    _configSubscription = ConfigService.configStream.listen((config) {
      if (mounted) {
        setState(() {
          _currentConfig = config;
          _selectedEnvironment = config.environment;
          // Only update controllers if they're not being edited
          if (!_ipController.selection.isValid) {
            _ipController.text = config.manualIP ?? '';
          }
          if (!_portController.selection.isValid) {
            _portController.text = config.apiPort.toString();
          }
        });
      }
    });
  }

  Future<void> _loadConfiguration() async {
    try {
      setState(() => _isLoading = true);
      
      final config = await ConfigService.getConfig();
      final status = await ConfigService.getStatus();
      
      setState(() {
        _currentConfig = config;
        _networkStatus = status;
        _selectedEnvironment = config.environment;
        _ipController.text = config.manualIP ?? '';
        _portController.text = config.apiPort.toString();
        _isLoading = false;
      });
    } catch (e) {
      _logger.e('Failed to load configuration: $e');
      setState(() => _isLoading = false);
    }
  }

  Future<void> _refreshConfiguration() async {
    try {
      await ConfigService.refreshConfiguration();
      await _loadConfiguration();
      _showSnackBar('Configuration refreshed', Colors.green);
    } catch (e) {
      _logger.e('Failed to refresh configuration: $e');
      _showSnackBar('Failed to refresh configuration', Colors.red);
    }
  }

  Future<void> _testConnection() async {
    try {
      setState(() => _isTestingConnection = true);
      
      // Get current configuration for testing
      final config = await ConfigService.getConfig();
      
      if (!config.manualIPEnabled || config.manualIP == null || config.manualIP!.isEmpty) {
        _showSnackBar('No server IP configured', Colors.orange);
        return;
      }
      
      // Perform actual HTTP health check
      final isReachable = await _performHealthCheck(config.baseUrl);
      _showSnackBar(
        isReachable ? 'Server is reachable! ✅' : 'Server is not reachable ❌',
        isReachable ? Colors.green : Colors.red,
      );
    } catch (e) {
      _logger.e('Connection test failed: $e');
      _showSnackBar('Connection test failed: $e', Colors.red);
    } finally {
      setState(() => _isTestingConnection = false);
    }
  }
  
  /// Perform actual HTTP health check
  Future<bool> _performHealthCheck(String baseUrl) async {
    try {
      final client = HttpClient();
      client.connectionTimeout = const Duration(seconds: 10);
      
      // Try to connect to the health endpoint
      final uri = Uri.parse('$baseUrl/health');
      final request = await client.getUrl(uri);
      final response = await request.close();
      
      client.close();
      
      _logger.i('Health check response: ${response.statusCode}');
      return response.statusCode >= 200 && response.statusCode < 300;
    } catch (e) {
      _logger.e('Health check failed: $e');
      return false;
    }
  }

  Future<void> _saveManualIP() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }
    
    try {
      final ip = _ipController.text.trim();
      
      // Validate IP address or hostname format
      if (!_isValidIPOrHostname(ip)) {
        _showSnackBar('Please enter a valid IP address or hostname', Colors.orange);
        return;
      }
      
      // Always enable manual IP since that's our only option now
      await ConfigService.setManualIP(ip, enabled: true);
      
      // Force refresh API client configuration immediately
      await _refreshAPIClientConfiguration();
      
      await _loadConfiguration();
      
      if (kDebugMode) {
        _logger.i('✅ [DEBUG] Manual IP updated to: $ip');
        _logger.i('✅ [DEBUG] API client base URL: ${ApiConstants.baseUrl}');
      }
      
      _showSnackBar('Server configuration saved ✅', Colors.green);
    } catch (e) {
      _logger.e('Failed to save server IP: $e');
      _showSnackBar('Failed to save server configuration: $e', Colors.red);
    }
  }
  
  /// Validate IP address or hostname
  bool _isValidIPOrHostname(String input) {
    if (input.isEmpty) return false;
    
    // Check for valid IPv4 address
    final ipv4Regex = RegExp(r'^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$');
    if (ipv4Regex.hasMatch(input)) return true;
    
    // Check for localhost
    if (input.toLowerCase() == 'localhost') return true;
    
    // Check for valid hostname (basic validation)
    final hostnameRegex = RegExp(r'^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?([\.]([a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?))*$');
    if (hostnameRegex.hasMatch(input)) return true;
    
    return false;
  }
  
  /// Force refresh API client configuration
  Future<void> _refreshAPIClientConfiguration() async {
    try {
      // Get the DioClient instance and refresh its configuration
      final dioClient = locate<DioClient>();
      await dioClient.refreshConfiguration();
      
      _logger.i('✅ API client configuration refreshed');
    } catch (e) {
      _logger.e('❌ Failed to refresh API client configuration: $e');
    }
  }

  Future<void> _savePort() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }
    
    try {
      final port = int.tryParse(_portController.text);
      if (port == null || port < 1 || port > 65535) {
        _showSnackBar('Please enter a valid port (1-65535)', Colors.orange);
        return;
      }
      
      await ConfigService.setAPIPort(port);
      
      // Force refresh API client configuration immediately
      await _refreshAPIClientConfiguration();
      
      await _loadConfiguration();
      
      if (kDebugMode) {
        _logger.i('✅ [DEBUG] API port updated to: $port');
        _logger.i('✅ [DEBUG] API client base URL: ${ApiConstants.baseUrl}');
      }
      
      _showSnackBar('API port saved ✅', Colors.green);
    } catch (e) {
      _logger.e('Failed to save port: $e');
      _showSnackBar('Failed to save API port: $e', Colors.red);
    }
  }

  Future<void> _useADBReverseConfig() async {
    try {
      // Set IP to localhost (127.0.0.1)
      await ConfigService.setManualIP('127.0.0.1', enabled: true);
      
      // Set Port to 8080
      await ConfigService.setAPIPort(8080);
      
      // Force refresh configuration
      await _refreshAPIClientConfiguration();
      await _loadConfiguration();
      
      if (kDebugMode) {
        _logger.i('✅ [DEBUG] Configured for ADB Reverse (127.0.0.1:8080)');
      }
      
      _showSnackBar('Configured for ADB Reverse (localhost:8080) ✅', Colors.green);
    } catch (e) {
      _logger.e('Failed to configure for ADB Reverse: $e');
      _showSnackBar('Failed to configure: $e', Colors.red);
    }
  }

  Future<void> _setEnvironment(Environment environment) async {
    try {
      await ConfigService.setEnvironment(environment);
      await _loadConfiguration();
      _showSnackBar('Environment changed to ${environment.name}', Colors.green);
    } catch (e) {
      _logger.e('Failed to set environment: $e');
      _showSnackBar('Failed to change environment', Colors.red);
    }
  }

  Future<void> _resetConfiguration() async {
    try {
      await ConfigService.resetToDefaults();
      await _loadConfiguration();
      _showSnackBar('Configuration reset to defaults', Colors.green);
    } catch (e) {
      _logger.e('Failed to reset configuration: $e');
      _showSnackBar('Failed to reset configuration', Colors.red);
    }
  }

  void _showSnackBar(String message, Color color) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: color,
        duration: const Duration(seconds: 3),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return Scaffold(
        appBar: AppBar(
          title: const Text('Network Settings'),
          backgroundColor: Colors.green[600],
          foregroundColor: Colors.white,
        ),
        body: const Center(
          child: CircularProgressIndicator(),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Network Settings'),
        backgroundColor: Colors.green[600],
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            onPressed: _refreshConfiguration,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (kDebugMode) _buildDebugModeIndicator(),
              _buildCurrentStatusCard(),
              const SizedBox(height: 16),
              _buildEnvironmentCard(),
              const SizedBox(height: 16),
              _buildManualIPCard(),
              const SizedBox(height: 16),
              _buildPortCard(),
              const SizedBox(height: 16),
              _buildActionsCard(),
              const SizedBox(height: 16),
              _buildDebugInfoCard(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCurrentStatusCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Current Configuration',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            _buildStatusRow('Environment', _currentConfig?.environment.name ?? 'Unknown'),
            _buildStatusRow('Base URL', _currentConfig?.baseUrl ?? 'Unknown'),
            _buildStatusRow('Server IP', _currentConfig?.manualIP ?? 'Not configured'),
            _buildStatusRow('Status', _currentConfig?.isOnline == true 
              ? 'Online ✅' : 'Offline ❌'),
            if (kDebugMode) _buildStatusRow('API Constants URL', ApiConstants.baseUrl),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _isTestingConnection ? null : _testConnection,
                icon: _isTestingConnection 
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.wifi_find),
                label: Text(_isTestingConnection ? 'Testing...' : 'Test Connection'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.blue,
                  foregroundColor: Colors.white,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEnvironmentCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Environment',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            ...Environment.values.map((env) => RadioListTile<Environment>(
              title: Text(env.name.toUpperCase()),
              value: env,
              groupValue: _selectedEnvironment,
              onChanged: (value) {
                if (value != null) {
                  setState(() => _selectedEnvironment = value);
                  _setEnvironment(value);
                }
              },
            )),
          ],
        ),
      ),
    );
  }

  Widget _buildManualIPCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Server Configuration',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Configure your API server connection manually. This is the only supported configuration method.',
              style: TextStyle(
                color: Colors.grey[600],
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _ipController,
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Please enter a server IP address or hostname';
                }
                if (!_isValidIPOrHostname(value.trim())) {
                  return 'Please enter a valid IP address or hostname';
                }
                return null;
              },
              decoration: InputDecoration(
                labelText: 'Server IP Address',
                hintText: 'e.g., 192.168.1.100 or localhost',
                prefixIcon: const Icon(Icons.computer),
                border: const OutlineInputBorder(),
                helperText: 'Enter the IP address or hostname of your API server',
                suffixIcon: kDebugMode && _currentConfig?.isOnline == true 
                  ? Icon(Icons.wifi, color: Colors.green)
                  : kDebugMode 
                    ? Icon(Icons.wifi_off, color: Colors.red)
                    : null,
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _saveManualIP,
                icon: const Icon(Icons.save),
                label: const Text('Save Server IP'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.green,
                  foregroundColor: Colors.white,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPortCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'API Port',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _portController,
              keyboardType: TextInputType.number,
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Please enter a port number';
                }
                final port = int.tryParse(value.trim());
                if (port == null || port < 1 || port > 65535) {
                  return 'Please enter a valid port (1-65535)';
                }
                return null;
              },
              decoration: const InputDecoration(
                labelText: 'Port Number',
                hintText: 'e.g., 3001',
                prefixIcon: Icon(Icons.settings_ethernet),
                border: OutlineInputBorder(),
                helperText: 'Default: 3001 for development',
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _savePort,
                icon: const Icon(Icons.save),
                label: const Text('Save Port'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.green,
                  foregroundColor: Colors.white,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildActionsCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Actions',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _resetConfiguration,
                icon: const Icon(Icons.restore),
                label: const Text('Reset to Defaults'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.orange,
                  foregroundColor: Colors.white,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDebugInfoCard() {
    if (_networkStatus == null) return const SizedBox();

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Debug Information',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.grey[100],
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                _formatDebugInfo(_networkStatus!),
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 12,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatusRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 100,
            child: Text(
              '$label:',
              style: const TextStyle(
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: TextStyle(
                color: Colors.grey[700],
                fontFamily: 'monospace',
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _formatDebugInfo(Map<String, dynamic> info) {
    final buffer = StringBuffer();
    info.forEach((key, value) {
      buffer.writeln('$key: $value');
    });
    
    // Add real-time debug info in debug mode
    if (kDebugMode) {
      buffer.writeln('\n--- Real-time Debug Info ---');
      buffer.writeln('API Constants Base URL: ${ApiConstants.baseUrl}');
      buffer.writeln('Debug Mode: ${kDebugMode}');
      buffer.writeln('Last Updated: ${DateTime.now().toIso8601String()}');
    }
    
    return buffer.toString();
  }
  
  /// Build debug mode indicator
  Widget _buildDebugModeIndicator() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: Colors.orange[100],
        border: Border.all(color: Colors.orange),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        children: [
          Icon(Icons.bug_report, color: Colors.orange[800]),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'DEBUG MODE: Real-time IP configuration enabled',
              style: TextStyle(
                color: Colors.orange[800],
                fontWeight: FontWeight.bold,
                fontSize: 14,
              ),
            ),
          ),
        ],
      ),
    );
  }
}