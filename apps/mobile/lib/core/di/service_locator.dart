import 'package:get_it/get_it.dart';
import 'package:local_auth/local_auth.dart';
import 'package:connectivity_plus/connectivity_plus.dart';

import '../services/auth_service.dart';
import '../services/jwt_storage_service.dart';
import '../services/device_service.dart';
import '../services/biometric_auth_service.dart';
import '../services/connectivity_service.dart';
import '../services/database_service.dart';
import '../services/user_sync_service.dart';
import '../graphql/graphql_client.dart';
import '../../features/auth/data/services/graphql_auth_service.dart';
import '../../features/auth/data/repositories/auth_repository.dart';
import '../../features/auth/presentation/blocs/auth_bloc.dart';

/// Service locator for dependency injection
/// 
/// Manages singleton instances of core services for the Agrinova mobile app.
/// All services are configured for GraphQL integration with the Go server.
class ServiceLocator {
  static final GetIt _getIt = GetIt.instance;

  /// Initialize all services in the correct order
  static Future<void> initialize() async {
    // Register Connectivity dependency first
    _getIt.registerLazySingleton<Connectivity>(
      () => Connectivity(),
    );

    // Core services (no dependencies)
    _getIt.registerLazySingleton<ConnectivityService>(
      () => ConnectivityService(_getIt<Connectivity>()),
    );
    
    _getIt.registerLazySingleton<JWTStorageService>(
      () => JWTStorageService(),
    );

    // LocalAuthentication instance
    _getIt.registerLazySingleton<LocalAuthentication>(
      () => LocalAuthentication(),
    );

    // DeviceService instance (static service wrapper)
    _getIt.registerLazySingleton<DeviceService>(
      () => DeviceService(),
    );
    
    _getIt.registerLazySingleton<BiometricAuthService>(
      () => BiometricAuthService(
        localAuth: _getIt<LocalAuthentication>(),
        jwtStorageService: _getIt<JWTStorageService>(),
        deviceService: _getIt<DeviceService>(),
      ),
    );

    _getIt.registerLazySingleton<DatabaseService>(
      () => DatabaseService(),
    );

    // GraphQL client (depends on connectivity and JWT storage)
    _getIt.registerLazySingleton<AgroGraphQLClient>(
      () => AgroGraphQLClient(
        jwtStorageService: _getIt<JWTStorageService>(),
        connectivityService: _getIt<ConnectivityService>(),
      ),
    );

    // Authentication service (depends on all above services)
    _getIt.registerLazySingleton<AuthService>(
      () => AuthService(
        graphqlClient: _getIt<AgroGraphQLClient>(),
        jwtStorageService: _getIt<JWTStorageService>(),
        biometricAuthService: _getIt<BiometricAuthService>(),
        connectivityService: _getIt<ConnectivityService>(),
      ),
    );

    // User sync service
    _getIt.registerLazySingleton<UserSyncService>(
      () => UserSyncService(),
    );

    // GraphQL auth service
    _getIt.registerLazySingleton<GraphQLAuthService>(
      () => GraphQLAuthService(
        graphqlClient: _getIt<AgroGraphQLClient>(),
      ),
    );

    // Auth repository
    _getIt.registerLazySingleton<AuthRepository>(
      () => AuthRepositoryImpl(
        graphqlService: _getIt<GraphQLAuthService>(),
        localAuth: _getIt<LocalAuthentication>(),
        jwtStorageService: _getIt<JWTStorageService>(),
        connectivityService: _getIt<ConnectivityService>(),
        userSyncService: _getIt<UserSyncService>(),
      ),
    );

    // Auth BLoC
    _getIt.registerLazySingleton<AuthBloc>(
      () => AuthBloc(
        authRepository: _getIt<AuthRepository>(),
        storageService: _getIt<JWTStorageService>(),
        connectivityService: _getIt<ConnectivityService>(),
      ),
    );

    // Initialize database
    await _getIt<DatabaseService>().initialize();
  }

  /// Get service instance
  static T get<T extends Object>() => _getIt<T>();

  /// Register additional service
  static void register<T extends Object>(T instance) {
    _getIt.registerSingleton<T>(instance);
  }

  /// Check if service is registered
  static bool isRegistered<T extends Object>() => _getIt.isRegistered<T>();

  /// Reset all services (for testing)
  static Future<void> reset() async {
    await _getIt.reset();
  }

  /// Dispose all services
  static Future<void> dispose() async {
    // Dispose services in reverse order
    if (_getIt.isRegistered<AuthBloc>()) {
      await _getIt<AuthBloc>().close();
    }
    
    if (_getIt.isRegistered<AuthService>()) {
      _getIt<AuthService>().dispose();
    }
    
    if (_getIt.isRegistered<AgroGraphQLClient>()) {
      await _getIt<AgroGraphQLClient>().dispose();
    }
    
    if (_getIt.isRegistered<DatabaseService>()) {
      await _getIt<DatabaseService>().close();
    }
    
    await _getIt.reset();
  }
}

/// Convenience getters for commonly used services
extension ServiceLocatorExtensions on ServiceLocator {
  static AuthService get auth => ServiceLocator.get<AuthService>();
  static JWTStorageService get storage => ServiceLocator.get<JWTStorageService>();
  static AgroGraphQLClient get graphql => ServiceLocator.get<AgroGraphQLClient>();
  static ConnectivityService get connectivity => ServiceLocator.get<ConnectivityService>();
  static BiometricAuthService get biometrics => ServiceLocator.get<BiometricAuthService>();
  static DatabaseService get database => ServiceLocator.get<DatabaseService>();
  static AuthRepository get authRepository => ServiceLocator.get<AuthRepository>();
  static AuthBloc get authBloc => ServiceLocator.get<AuthBloc>();
  static GraphQLAuthService get graphqlAuth => ServiceLocator.get<GraphQLAuthService>();
  static UserSyncService get userSync => ServiceLocator.get<UserSyncService>();
}