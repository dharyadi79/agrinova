import 'package:local_auth/local_auth.dart';
import '../../../../core/services/unified_secure_storage_service.dart';
import '../../../../core/constants/api_constants.dart';
import '../../../../core/models/jwt_models.dart';

abstract class AuthLocalDataSource {
  // Token Management
  Future<void> saveAuthData(JWTLoginResponse response);
  Future<void> saveRefreshData(JWTRefreshResponse response);
  Future<void> clearAuthData();
  Future<void> emergencyClearAuthData(); // Fire-and-forget
  
  // Retrieval
  Future<String?> getAccessToken();
  Future<String?> getRefreshToken();
  Future<User?> getUser();
  Future<bool> hasValidAuth();
  
  // Biometrics
  Future<bool> isBiometricSupported();
  Future<bool> authenticateBiometric({String reason});
  Future<void> setBiometricEnabled(bool enabled);
  Future<bool> isBiometricEnabled();
  
  // Device Trust
  Future<void> setDeviceTrusted(bool trusted);
  Future<bool> isDeviceTrusted();
}

class AuthLocalDataSourceImpl implements AuthLocalDataSource {
  final UnifiedSecureStorageService _storageService; // Singleton access or injected
  final LocalAuthentication _localAuth;

  AuthLocalDataSourceImpl({
    required LocalAuthentication localAuth,
    // Storage service is static singleton in this codebase, but we can wrap it
  }) : _localAuth = localAuth, _storageService = UnifiedSecureStorageService.instance;

  @override
  Future<void> saveAuthData(JWTLoginResponse response) async {
    // Bridge to UnifiedSecureStorageService
    // Only saving one set of tokens now
    await UnifiedSecureStorageService.storeLoginTokens(response);
  }

  @override
  Future<void> saveRefreshData(JWTRefreshResponse response) async {
    await UnifiedSecureStorageService.storeRefreshTokens(response);
  }

  @override
  Future<void> clearAuthData() async {
    await UnifiedSecureStorageService.clearAuthData();
  }
  
  @override
  Future<void> emergencyClearAuthData() async {
    UnifiedSecureStorageService.emergencyClearAll();
  }

  @override
  Future<String?> getAccessToken() => UnifiedSecureStorageService.getAccessToken();

  @override
  Future<String?> getRefreshToken() => UnifiedSecureStorageService.getRefreshToken();
  
  @override
  Future<User?> getUser() => UnifiedSecureStorageService.getUserInfo();

  @override
  Future<bool> hasValidAuth() => UnifiedSecureStorageService.isAuthenticated();

  // --- Biometrics ---

  @override
  Future<bool> isBiometricSupported() async {
     try {
      final isAvailable = await _localAuth.canCheckBiometrics;
      if (!isAvailable) return false;
      final bios = await _localAuth.getAvailableBiometrics();
      return bios.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<bool> authenticateBiometric({String reason = 'Authenticate'}) async {
    try {
      return await _localAuth.authenticate(
        localizedReason: reason,
        options: const AuthenticationOptions(
          biometricOnly: false,
          stickyAuth: true,
        ),
      );
    } catch (e) {
      return false;
    }
  }

  @override
  Future<void> setBiometricEnabled(bool enabled) async {
    await UnifiedSecureStorageService.setBiometricEnabled(enabled);
  }

  @override
  Future<bool> isBiometricEnabled() async {
    return await UnifiedSecureStorageService.isBiometricEnabled();
  }
  
  @override
  Future<void> setDeviceTrusted(bool trusted) async {
    await UnifiedSecureStorageService.setDeviceTrusted(trusted);
  }
  
  @override
  Future<bool> isDeviceTrusted() async {
    return await UnifiedSecureStorageService.isDeviceTrusted();
  }
}
