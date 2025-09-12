import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:dart_jsonwebtoken/dart_jsonwebtoken.dart';

import '../models/jwt_models.dart';
import '../constants/api_constants.dart';

class JWTStorageService {
  // Secure Storage instance with platform-specific configuration
  static const _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(
      encryptedSharedPreferences: true,
      sharedPreferencesName: SecurityConstants.androidSharedPrefsName,
      preferencesKeyPrefix: SecurityConstants.secureStorageKeyPrefix,
    ),
    iOptions: IOSOptions(
      groupId: SecurityConstants.iosKeychainGroupId,
      accountName: SecurityConstants.iosKeychainAccountName,
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );

  /// Store JWT tokens from AuthPayload response securely (Go GraphQL API)
  Future<void> storeAuthPayload(AuthPayload response) async {
    try {
      // 🔍 DEBUG: Log user object before storing
      print('🔍 JWTStorageService: Storing AuthPayload tokens and data');
      print('🔍 User object received for storage:');
      print('   - ID: ${response.user.id}');
      print('   - Username: ${response.user.username}');
      print('   - Email: ${response.user.email}');
      print('   - Nama: ${response.user.nama}');
      print('   - Role: ${response.user.role}');
      print('   - Company ID: ${response.user.companyId}');
      
      final userJson = response.user.toJson();
      print('🔍 User.toJson() result: $userJson');
      
      await Future.wait([
        _storage.write(
          key: ApiConstants.accessTokenKey,
          value: response.accessToken,
        ),
        _storage.write(
          key: ApiConstants.refreshTokenKey,
          value: response.refreshToken,
        ),
        if (response.offlineToken != null)
          _storage.write(
            key: ApiConstants.offlineTokenKey,
            value: response.offlineToken!,
          ),
        _storage.write(
          key: ApiConstants.userInfoKey,
          value: jsonEncode(userJson),
        ),
        _storage.write(
          key: 'token_expires_at',
          value: response.expiresAt,
        ),
        if (response.refreshExpiresAt != null)
          _storage.write(
            key: 'refresh_expires_at',
            value: response.refreshExpiresAt!,
          ),
        if (response.offlineExpiresAt != null)
          _storage.write(
            key: 'offline_expires_at',
            value: response.offlineExpiresAt!,
          ),
        if (response.assignments != null)
          _storage.write(
            key: 'user_assignments',
            value: jsonEncode(response.assignments!.toJson()),
          ),
      ]);
    } catch (e) {
      throw Exception('Failed to store AuthPayload: $e');
    }
  }

  /// Store JWT tokens from login response securely
  Future<void> storeTokens(JWTLoginResponse response) async {
    try {
      // 🔍 DEBUG: Log user object before storing
      print('🔍 JWTStorageService: Storing user tokens and data');
      print('🔍 User object received for storage:');
      print('   - ID: ${response.user.id}');
      print('   - Username: ${response.user.username}');
      print('   - Email: ${response.user.email}');
      print('   - Full Name: ${response.user.fullName}');
      print('   - Role: ${response.user.role}');
      print('   - Company ID: ${response.user.companyId}');
      
      final userJson = response.user.toJson();
      print('🔍 User.toJson() result: $userJson');
      print('🔍 JSON contains fullName key: ${userJson.containsKey('fullName')}');
      print('🔍 JSON fullName value: ${userJson['fullName']}');
      
      await Future.wait([
        _storage.write(
          key: ApiConstants.accessTokenKey,
          value: response.accessToken,
        ),
        _storage.write(
          key: ApiConstants.refreshTokenKey,
          value: response.refreshToken,
        ),
        _storage.write(
          key: ApiConstants.offlineTokenKey,
          value: response.offlineToken,
        ),
        _storage.write(
          key: ApiConstants.deviceBindingKey,
          value: response.deviceBinding,
        ),
        _storage.write(
          key: ApiConstants.userInfoKey,
          value: jsonEncode(userJson),
        ),
        _storage.write(
          key: 'session_info',
          value: jsonEncode(response.session.toJson()),
        ),
        _storage.write(
          key: 'token_expires_at',
          value: response.expiresAt.toIso8601String(),
        ),
        _storage.write(
          key: 'offline_expires_at',
          value: response.offlineExpiresAt.toIso8601String(),
        ),
        _storage.write(
          key: 'device_trusted',
          value: response.deviceTrusted.toString(),
        ),
      ]);
    } catch (e) {
      throw Exception('Failed to store tokens: $e');
    }
  }

  /// Store tokens from refresh response
  Future<void> storeRefreshTokens(JWTRefreshResponse response) async {
    try {
      await Future.wait([
        _storage.write(
          key: ApiConstants.accessTokenKey,
          value: response.accessToken,
        ),
        _storage.write(
          key: ApiConstants.refreshTokenKey,
          value: response.refreshToken,
        ),
        _storage.write(
          key: ApiConstants.offlineTokenKey,
          value: response.offlineToken,
        ),
        _storage.write(
          key: ApiConstants.deviceBindingKey,
          value: response.deviceBinding,
        ),
        _storage.write(
          key: 'session_info',
          value: jsonEncode(response.session.toJson()),
        ),
        _storage.write(
          key: 'token_expires_at',
          value: response.expiresAt.toIso8601String(),
        ),
        _storage.write(
          key: 'offline_expires_at',
          value: response.offlineExpiresAt.toIso8601String(),
        ),
        _storage.write(
          key: 'device_trusted',
          value: response.deviceTrusted.toString(),
        ),
      ]);
    } catch (e) {
      throw Exception('Failed to store refresh tokens: $e');
    }
  }

  /// Get JWT access token
  Future<String?> getAccessToken() async {
    try {
      return await _storage.read(key: ApiConstants.accessTokenKey);
    } catch (e) {
      return null;
    }
  }

  /// Get JWT refresh token
  Future<String?> getRefreshToken() async {
    try {
      return await _storage.read(key: ApiConstants.refreshTokenKey);
    } catch (e) {
      return null;
    }
  }

  /// Get JWT offline token
  Future<String?> getOfflineToken() async {
    try {
      return await _storage.read(key: ApiConstants.offlineTokenKey);
    } catch (e) {
      return null;
    }
  }

  /// Get device binding token
  Future<String?> getDeviceBinding() async {
    try {
      return await _storage.read(key: ApiConstants.deviceBindingKey);
    } catch (e) {
      return null;
    }
  }

  /// Parse JWT token payload with enhanced error handling
  JWTPayload? parseJWTPayload(String token) {
    try {
      if (token.isEmpty) {
        print('Error parsing JWT payload: Empty token provided');
        return null;
      }

      // Decode the JWT token
      final jwt = JWT.decode(token);
      
      if (jwt.payload == null) {
        print('Error parsing JWT payload: JWT payload is null');
        return null;
      }

      // Ensure payload is a Map<String, dynamic>
      final payload = jwt.payload;
      if (payload is! Map<String, dynamic>) {
        print('Error parsing JWT payload: Payload is not a valid JSON object, got: ${payload.runtimeType}');
        return null;
      }

      // Validate required fields before parsing
      final requiredFields = ['sub', 'role', 'permissions', 'iat', 'exp', 'jti'];
      for (final field in requiredFields) {
        if (!payload.containsKey(field) || payload[field] == null) {
          print('Error parsing JWT payload: Missing required field: $field');
          return null;
        }
      }
      
      // Username is optional - if not present, 'sub' will be used as fallback
      if (!payload.containsKey('username') || payload['username'] == null) {
        print('JWT payload: username field not present, will use sub as fallback');
        // Don't return null - this is acceptable
      }

      // Ensure permissions is a list
      if (payload['permissions'] is! List) {
        print('Error parsing JWT payload: Permissions field is not a list, got: ${payload['permissions'].runtimeType}');
        return null;
      }

      // Convert permissions to List<String> if needed
      final permissions = (payload['permissions'] as List)
          .map((e) => e?.toString() ?? '')
          .where((e) => e.isNotEmpty)
          .toList();

      if (permissions.isEmpty) {
        print('Error parsing JWT payload: No valid permissions found');
        return null;
      }

      // Create a safe payload copy with validated data
      final safePayload = Map<String, dynamic>.from(payload);
      safePayload['permissions'] = permissions;
      
      // Validate and convert numeric fields
      final iatValue = payload['iat'];
      final expValue = payload['exp'];
      
      if (iatValue is! int && iatValue is! num) {
        print('Error parsing JWT payload: Invalid iat field type: ${iatValue.runtimeType}');
        return null;
      }
      
      if (expValue is! int && expValue is! num) {
        print('Error parsing JWT payload: Invalid exp field type: ${expValue.runtimeType}');
        return null;
      }
      
      // Ensure numeric fields are integers
      safePayload['iat'] = (iatValue is num) ? iatValue.toInt() : iatValue;
      safePayload['exp'] = (expValue is num) ? expValue.toInt() : expValue;

      try {
        return JWTPayload.fromJson(safePayload);
      } catch (parseError) {
        print('Error creating JWTPayload from JSON: $parseError');
        print('Safe payload keys: ${safePayload.keys.toList()}');
        print('Safe payload values: ${safePayload.values.map((v) => '${v.runtimeType}: $v').toList()}');
        return null;
      }
    } catch (e) {
      print('Error parsing JWT payload: $e');
      print('Token preview (first 50 chars): ${token.length > 50 ? token.substring(0, 50) : token}...');
      return null;
    }
  }

  /// Check if JWT token is expired
  bool isTokenExpired(String token) {
    try {
      final payload = parseJWTPayload(token);
      return payload?.isExpired ?? true;
    } catch (e) {
      return true;
    }
  }

  /// Check if JWT token should be refreshed (within threshold)
  bool shouldRefreshToken(String token) {
    try {
      final payload = parseJWTPayload(token);
      return payload?.shouldRefresh ?? true;
    } catch (e) {
      return true;
    }
  }

  /// Get token expiration time
  Future<DateTime?> getTokenExpirationTime() async {
    try {
      final expiresAtString = await _storage.read(key: 'token_expires_at');
      if (expiresAtString != null) {
        return DateTime.parse(expiresAtString);
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /// Get offline token expiration time
  Future<DateTime?> getOfflineTokenExpirationTime() async {
    try {
      final expiresAtString = await _storage.read(key: 'offline_expires_at');
      if (expiresAtString != null) {
        return DateTime.parse(expiresAtString);
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /// Validate offline JWT token
  Future<bool> validateOfflineToken() async {
    try {
      final offlineToken = await getOfflineToken();
      if (offlineToken == null) return false;

      // Check if token is expired
      if (isTokenExpired(offlineToken)) return false;

      // Parse token payload for additional validation
      final payload = parseJWTPayload(offlineToken);
      if (payload == null) return false;

      // Validate device fingerprint consistency (if available)
      final storedDeviceInfo = await getStoredDeviceInfo();
      if (storedDeviceInfo != null && payload.deviceId != null && payload.deviceFingerprint != null) {
        // Check if device ID matches
        if (payload.deviceId != storedDeviceInfo.deviceId) {
          print('Device ID mismatch in offline token validation');
          return false;
        }
        
        // Check if device fingerprint matches  
        if (payload.deviceFingerprint != storedDeviceInfo.fingerprint) {
          print('Device fingerprint mismatch in offline token validation');
          return false;
        }
      } else if (storedDeviceInfo != null && (payload.deviceId == null || payload.deviceFingerprint == null)) {
        print('Token missing device binding information - validation skipped');
      }

      return true;
    } catch (e) {
      print('Error validating offline token: $e');
      return false;
    }
  }

  /// Get stored user information
  Future<User?> getUserInfo() async {
    try {
      final userJson = await _storage.read(key: ApiConstants.userInfoKey);
      if (userJson == null) return null;

      // 🔍 DEBUG: Log stored user data retrieval
      print('🔍 JWTStorageService: Retrieving stored user data');
      print('🔍 Raw stored JSON: $userJson');

      final userMap = jsonDecode(userJson) as Map<String, dynamic>;
      print('🔍 Parsed user map: $userMap');
      print('🔍 Map contains fullName key: ${userMap.containsKey('fullName')}');
      print('🔍 Map fullName value: ${userMap['fullName']}');
      
      final user = User.fromJson(userMap);
      print('🔍 User object after deserialization:');
      print('   - ID: ${user.id}');
      print('   - Username: ${user.username}');
      print('   - Email: ${user.email}');
      print('   - Full Name: ${user.fullName}');
      print('   - Role: ${user.role}');
      print('   - Company ID: ${user.companyId}');
      
      return user;
    } catch (e) {
      print('🔍 JWTStorageService: Error retrieving user info: $e');
      return null;
    }
  }

  /// Get current logged-in username for audit trails
  Future<String?> getCurrentUsername() async {
    try {
      // First try to get from stored user info
      final user = await getUserInfo();
      if (user?.username != null && user!.username.isNotEmpty) {
        return user.username;
      }

      // Fallback: parse from access token payload
      final accessToken = await getAccessToken();
      if (accessToken != null) {
        final payload = parseJWTPayload(accessToken);
        if (payload != null) {
          return payload.effectiveUsername;
        }
      }

      // Last fallback: parse from offline token
      final offlineToken = await getOfflineToken();
      if (offlineToken != null) {
        final payload = parseJWTPayload(offlineToken);
        if (payload != null) {
          return payload.effectiveUsername;
        }
      }

      return null;
    } catch (e) {
      print('Error getting current username: $e');
      return null;
    }
  }

  /// Get current user ID for database relations
  Future<String?> getCurrentUserId() async {
    try {
      final user = await getUserInfo();
      if (user?.id != null && user!.id.isNotEmpty) {
        return user.id;
      }

      // Fallback: parse from token
      final accessToken = await getAccessToken();
      if (accessToken != null) {
        final payload = parseJWTPayload(accessToken);
        if (payload != null) {
          return payload.sub;
        }
      }

      return null;
    } catch (e) {
      print('Error getting current user ID: $e');
      return null;
    }
  }

  /// Get stored session information
  Future<Session?> getSessionInfo() async {
    try {
      final sessionJson = await _storage.read(key: 'session_info');
      if (sessionJson == null) return null;

      final sessionMap = jsonDecode(sessionJson) as Map<String, dynamic>;
      return Session.fromJson(sessionMap);
    } catch (e) {
      return null;
    }
  }

  /// Check if device is trusted
  Future<bool> isDeviceTrusted() async {
    try {
      final trustedString = await _storage.read(key: 'device_trusted');
      return trustedString == 'true';
    } catch (e) {
      return false;
    }
  }

  /// Clear all stored tokens and user data (optimized for fast logout)
  Future<void> clearTokens() async {
    try {
      // Parallel deletion with timeout protection
      await Future.wait([
        _storage.delete(key: ApiConstants.accessTokenKey),
        _storage.delete(key: ApiConstants.refreshTokenKey),
        _storage.delete(key: ApiConstants.offlineTokenKey),
        _storage.delete(key: ApiConstants.deviceBindingKey),
        _storage.delete(key: ApiConstants.userInfoKey),
        _storage.delete(key: 'session_info'),
        _storage.delete(key: 'token_expires_at'),
        _storage.delete(key: 'offline_expires_at'),
        _storage.delete(key: 'device_trusted'),
      ]).timeout(
        const Duration(seconds: 3),
        onTimeout: () {
          print('⚠️ Token clearing timed out after 3 seconds - some tokens may remain');
          // Don't throw error - partial cleanup is acceptable for logout
          return <void>[];
        },
      );
      print('✅ All tokens cleared successfully');
    } catch (e) {
      print('⚠️ Token clearing error (non-critical): $e');
      // Don't throw exception - even partial cleanup allows logout to proceed
      // The user is effectively logged out even if some tokens remain
    }
  }
  
  /// Emergency clear all tokens (fire-and-forget for fastest logout)
  Future<void> emergencyClearTokens() async {
    // Fire-and-forget token clearing - don't await or handle errors
    _storage.delete(key: ApiConstants.accessTokenKey);
    _storage.delete(key: ApiConstants.refreshTokenKey);
    _storage.delete(key: ApiConstants.offlineTokenKey);
    _storage.delete(key: ApiConstants.deviceBindingKey);
    _storage.delete(key: ApiConstants.userInfoKey);
    _storage.delete(key: 'session_info');
    _storage.delete(key: 'token_expires_at');
    _storage.delete(key: 'offline_expires_at');
    _storage.delete(key: 'device_trusted');
    
    print('🚀 Emergency token clearing initiated (fire-and-forget)');
  }

  /// Check if user is currently authenticated
  Future<bool> isAuthenticated() async {
    try {
      final accessToken = await getAccessToken();
      if (accessToken == null) return false;

      // Check if token is not expired
      return !isTokenExpired(accessToken);
    } catch (e) {
      return false;
    }
  }

  /// Check if offline authentication is available
  Future<bool> hasValidOfflineAuth() async {
    try {
      // First check if offline token is present and valid
      final isValidToken = await validateOfflineToken();
      if (!isValidToken) return false;
      
      // Check if offline token expiration time is still valid
      final offlineExpiryTime = await getOfflineTokenExpirationTime();
      if (offlineExpiryTime == null || offlineExpiryTime.isBefore(DateTime.now())) {
        return false;
      }
      
      // Check if user info and session are available
      final user = await getUserInfo();
      final session = await getSessionInfo();
      if (user == null || session == null) {
        return false;
      }
      
      // Check if device info is consistent
      final storedDeviceInfo = await getStoredDeviceInfo();
      if (storedDeviceInfo == null) {
        return false;
      }
      
      return true;
    } catch (e) {
      print('Error checking offline auth availability: $e');
      return false;
    }
  }

  /// Get authentication headers for API requests
  Future<Map<String, String>> getAuthHeaders() async {
    final headers = <String, String>{};
    
    try {
      final accessToken = await getAccessToken();
      if (accessToken != null) {
        headers[ApiConstants.authorizationHeader] = 
            '${ApiConstants.bearerPrefix}$accessToken';
      }
    } catch (e) {
      print('Failed to get auth headers: $e');
    }

    return headers;
  }

  /// Store device info for offline usage
  Future<void> storeDeviceInfo(DeviceInfo deviceInfo) async {
    try {
      await _storage.write(
        key: ApiConstants.deviceInfoKey,
        value: jsonEncode(deviceInfo.toJson()),
      );
    } catch (e) {
      throw Exception('Failed to store device info: $e');
    }
  }

  /// Get stored device info
  Future<DeviceInfo?> getStoredDeviceInfo() async {
    try {
      final deviceJson = await _storage.read(key: ApiConstants.deviceInfoKey);
      if (deviceJson == null) return null;

      final deviceMap = jsonDecode(deviceJson) as Map<String, dynamic>;
      return DeviceInfo.fromJson(deviceMap);
    } catch (e) {
      return null;
    }
  }

  /// Check if token needs refresh based on expiration time
  Future<bool> needsTokenRefresh() async {
    try {
      final expirationTime = await getTokenExpirationTime();
      if (expirationTime == null) return true;

      final now = DateTime.now();
      final thresholdTime = expirationTime.subtract(ApiConstants.tokenRefreshThreshold);
      
      return now.isAfter(thresholdTime);
    } catch (e) {
      return true;
    }
  }

  /// Store JWT access token
  Future<void> storeAccessToken(String token) async {
    try {
      await _storage.write(
        key: ApiConstants.accessTokenKey,
        value: token,
      );
    } catch (e) {
      throw Exception('Failed to store access token: $e');
    }
  }
  
  /// Alias for storeAccessToken
  Future<void> saveAccessToken(String token) async {
    await storeAccessToken(token);
  }
  
  /// Get comprehensive authentication status
  Future<Map<String, dynamic>> getAuthStatus() async {
    try {
      final hasAccessToken = await getAccessToken() != null;
      final hasRefreshToken = await getRefreshToken() != null;
      final hasOfflineToken = await getOfflineToken() != null;
      final isAuth = await isAuthenticated();
      final hasOfflineAuth = await hasValidOfflineAuth();
      final needsRefresh = await needsTokenRefresh();
      final deviceTrusted = await isDeviceTrusted();
      final user = await getUserInfo();
      final session = await getSessionInfo();
      final deviceInfo = await getStoredDeviceInfo();
      final tokenExpiryTime = await getTokenExpirationTime();
      final offlineTokenExpiryTime = await getOfflineTokenExpirationTime();

      return {
        'hasAccessToken': hasAccessToken,
        'hasRefreshToken': hasRefreshToken,
        'hasOfflineToken': hasOfflineToken,
        'isAuthenticated': isAuth,
        'hasValidOfflineAuth': hasOfflineAuth,
        'needsTokenRefresh': needsRefresh,
        'deviceTrusted': deviceTrusted,
        'hasUserInfo': user != null,
        'hasSessionInfo': session != null,
        'hasDeviceInfo': deviceInfo != null,
        'tokenExpiryTime': tokenExpiryTime?.toIso8601String(),
        'offlineTokenExpiryTime': offlineTokenExpiryTime?.toIso8601String(),
        'username': user?.username,
        'role': user?.role,
        'deviceId': deviceInfo?.deviceId,
      };
    } catch (e) {
      return {
        'error': e.toString(),
      };
    }
  }

  /// Debug method to print comprehensive offline authentication status
  Future<void> debugOfflineAuthStatus() async {
    print('=== OFFLINE AUTHENTICATION DEBUG ===');
    try {
      final status = await getAuthStatus();
      status.forEach((key, value) {
        print('$key: $value');
      });
      
      // Additional offline token analysis
      final offlineToken = await getOfflineToken();
      if (offlineToken != null) {
        final payload = parseJWTPayload(offlineToken);
        if (payload != null) {
          print('Offline token payload:');
          print('  - Username: ${payload.effectiveUsername}');
          print('  - Role: ${payload.role}');
          print('  - Device ID: ${payload.deviceId ?? 'Not set'}');
          print('  - Device Fingerprint: ${payload.deviceFingerprint ?? 'Not set'}');
          print('  - Session ID: ${payload.sessionId ?? 'Not set'}');
          print('  - Company ID: ${payload.companyId ?? 'Not set'}');
          print('  - Permissions: ${payload.permissions.join(', ')}');
          print('  - Expires: ${payload.expirationDate}');
          print('  - Is Expired: ${payload.isExpired}');
        } else {
          print('Failed to parse offline token payload - check logs above for detailed error');
        }
      }
    } catch (e) {
      print('Error in debug status: $e');
    }
    print('=== END DEBUG ===');
  }
}