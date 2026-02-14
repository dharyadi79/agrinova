/// @deprecated This file is deprecated and not used.
/// Use [dependency_injection.dart] instead for all service registrations.
/// This file will be removed in a future version.
///
/// The main DI file is `dependency_injection.dart` which contains:
/// - External dependencies (SharedPreferences, Logger, Connectivity, etc.)
/// - Core services (JWT, Database, GraphQL, etc.)
/// - Repositories and BLoCs
///
/// Access services via `service_locator.dart`:
/// ```dart
/// import 'package:agrinova_mobile/core/di/service_locator.dart';
/// final authService = ServiceLocator.get<AuthService>();
/// ```
library deprecated_di;

import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:logger/logger.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:internet_connection_checker/internet_connection_checker.dart';
import 'package:local_auth/local_auth.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:camera/camera.dart';

import '../config/app_config.dart';
import '../constants/api_constants.dart';
import '../models/jwt_models.dart';
import '../services/jwt_storage_service.dart';
import '../services/connectivity_service.dart';
import '../services/database_service.dart';
import '../services/biometric_auth_service.dart';
import '../services/config_service.dart';
import '../services/device_service.dart';
import '../services/location_service.dart';
import '../services/camera_service.dart';
import '../services/notification_service.dart';
import '../services/enhanced_batch_sync_service.dart';
import '../services/permission_service.dart';
import '../services/photo_compression_service.dart';
import '../services/jwt_qr_service.dart';
import '../database/enhanced_database_service.dart';
import '../services/gate_check_camera_service.dart';
import '../graphql/graphql_client.dart';
// Remove the ambiguous import
// import '../graphql/auth_service.dart';
import '../repositories/partial_update_repository.dart';
import '../services/user_sync_service.dart';
import '../../features/auth/data/repositories/auth_repository.dart';
import '../../features/auth/data/services/graphql_auth_service.dart';

final GetIt sl = GetIt.instance;

@Deprecated('Use ServiceLocator from dependency_injection.dart instead')
class ServiceLocator {
  static Future<void> init() async {
    await _registerExternalDependencies();
    await _registerCoreServices();
    await _registerDataSources();
    await _registerRepositories();
    await _registerBlocs();
  }

  static Future<void> _registerExternalDependencies() async {
    // Register External Services
    sl.registerLazySingleton<LocalAuthentication>(() => LocalAuthentication());
    sl.registerLazySingleton<FirebaseMessaging>(() => FirebaseMessaging.instance);
    sl.registerLazySingleton<FlutterLocalNotificationsPlugin>(() => FlutterLocalNotificationsPlugin());
    sl.registerLazySingleton<Connectivity>(() => Connectivity());
    
    // Initialize available cameras
    try {
      final cameras = await availableCameras();
      sl.registerSingleton<List<CameraDescription>>(cameras);
    } catch (e) {
      print('Warning: Could not initialize cameras: $e');
      sl.registerSingleton<List<CameraDescription>>([]);
    }
  }

  static Future<void> _registerCoreServices() async {
    // Core Services
    sl.registerLazySingleton<JWTStorageService>(() => JWTStorageService());
    sl.registerLazySingleton<DatabaseService>(() => DatabaseService());
    sl.registerLazySingleton<PermissionService>(() => PermissionService());
    sl.registerLazySingleton<ConnectivityService>(() => ConnectivityService(sl<Connectivity>()));
    sl.registerLazySingleton<UserSyncService>(() => UserSyncService());
    
    // Advanced Services
    sl.registerLazySingleton<LocationService>(() => LocationService(
      permissionService: sl<PermissionService>(),
    ));
    
    sl.registerLazySingleton<CameraService>(() => CameraService(
      cameras: sl<List<CameraDescription>>(),
      permissionService: sl<PermissionService>(),
    ));
    
    sl.registerLazySingleton<NotificationService>(() => NotificationService(
      firebaseMessaging: sl<FirebaseMessaging>(),
      localNotifications: sl<FlutterLocalNotificationsPlugin>(),
    ));

    // Device Service
    sl.registerLazySingleton<DeviceService>(() => DeviceService());
    
    // Biometric Auth Service
    sl.registerLazySingleton<BiometricAuthService>(() => BiometricAuthService(
      localAuth: sl<LocalAuthentication>(),
      jwtStorageService: sl<JWTStorageService>(),
    ));

    // Register Enhanced Database Service
    sl.registerLazySingleton<EnhancedDatabaseService>(() => EnhancedDatabaseService());

    // Register Gate Check specific services
    sl.registerLazySingleton<GateCheckCameraService>(() => GateCheckCameraService(
      permissionService: sl<PermissionService>(),
      locationService: sl<LocationService>(),
    ));
    
    sl.registerLazySingleton<JWTQRService>(() => JWTQRService());

    // Register minimal Dio Client for app updates
    // Removed for now as we're using GraphQL
  }

  static Future<void> _registerDataSources() async {
    // GraphQL Services
    sl.registerLazySingleton<AgroGraphQLClient>(() => AgroGraphQLClient(
      jwtStorageService: sl<JWTStorageService>(),
      connectivityService: sl<ConnectivityService>(),
    ));
    
    sl.registerLazySingleton<GraphQLAuthService>(() => GraphQLAuthService(
      graphqlClient: sl<AgroGraphQLClient>(),
    ));
  }

  static Future<void> _registerRepositories() async {
    // Auth Repository
    sl.registerLazySingleton<AuthRepository>(() => AuthRepositoryImpl(
      graphqlService: sl<GraphQLAuthService>(),
      localAuth: sl<LocalAuthentication>(),
      jwtStorageService: sl<JWTStorageService>(),
      connectivityService: sl<ConnectivityService>(),
    ));

    // Partial Update Repository
    sl.registerLazySingleton<PartialUpdateRepository>(() => PartialUpdateRepository(
      databaseService: sl<DatabaseService>(),
    ));
  }

  static Future<void> _registerBlocs() async {
    // Auth BLoC is registered in the auth feature
  }
}

// Helper function for easy access
T locate<T extends Object>() => sl<T>();