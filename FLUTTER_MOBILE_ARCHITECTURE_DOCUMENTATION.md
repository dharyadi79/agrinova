# Agrinova Flutter Mobile Application Architecture Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture Overview](#architecture-overview)
3. [Project Structure](#project-structure)
4. [Offline-First Architecture](#offline-first-architecture)
5. [JWT Authentication & Security](#jwt-authentication--security)
6. [Database Architecture](#database-architecture)
7. [State Management](#state-management)
8. [Dependency Injection](#dependency-injection)
9. [Configuration Management](#configuration-management)
10. [Network & Connectivity](#network--connectivity)
11. [Device Features](#device-features)
12. [Synchronization System](#synchronization-system)
13. [Performance Optimizations](#performance-optimizations)
14. [Security Best Practices](#security-best-practices)
15. [Testing Strategy](#testing-strategy)
16. [Development Setup](#development-setup)
17. [Deployment Guide](#deployment-guide)

## Project Overview

The Agrinova Flutter mobile application is an enterprise-grade palm oil management system designed with **offline-first architecture** and **JWT authentication**. It serves multiple user roles (Mandor, Asisten, Satpam, Manager, Area Manager, Company Admin, Super Admin) with comprehensive harvest data collection, approval workflows, and gate check operations.

### Key Features
- **Offline-First Operations**: Full functionality for 30-day offline periods
- **JWT Authentication**: Enterprise-grade security with device binding
- **Role-Based Access Control**: 7 distinct user roles with specific permissions
- **Real-time Synchronization**: Automatic data sync when connectivity returns
- **Biometric Authentication**: Fingerprint and Face ID support
- **Cross-Platform**: Single Flutter codebase for Android and iOS

## Architecture Overview

### Design Patterns
- **Clean Architecture**: Domain-driven design with clear separation of concerns
- **Repository Pattern**: Data abstraction layer for API and local database
- **BLoC Pattern**: State management with business logic separation
- **Dependency Injection**: Service locator pattern using GetIt
- **Offline-First**: Local-first data strategy with sync capabilities

### Technology Stack
```yaml
Framework: Flutter 3.10.0+
Language: Dart 3.0.0+
State Management: Flutter BLoC 9.1.1
Database: SQLite (sqflite 2.3.0)
Security: Flutter Secure Storage 9.0.0
Authentication: JWT with dart_jsonwebtoken 3.2.0
Biometrics: local_auth 2.1.7
HTTP: Dio 5.3.4 with Retrofit 4.0.3
Dependency Injection: GetIt 8.2.0
```

## Project Structure

```
apps/mobile/lib/
├── core/                           # Core infrastructure
│   ├── config/                     # Application configuration
│   │   └── app_config.dart         # Environment & role configurations
│   ├── constants/                  # Application constants
│   │   └── api_constants.dart      # API endpoints & headers
│   ├── database/                   # Database services
│   │   ├── database_service.dart   # SQLite service
│   │   └── enhanced_database_service.dart
│   ├── di/                         # Dependency injection
│   │   └── dependency_injection.dart # Service locator setup
│   ├── error/                      # Error handling
│   │   ├── app_error.dart          # Custom error types
│   │   ├── error_handler.dart      # Global error handling
│   │   └── error_reporter.dart     # Error reporting service
│   ├── models/                     # Core data models
│   │   ├── jwt_models.dart         # JWT authentication models
│   │   └── app_update_models.dart  # App update models
│   ├── network/                    # Network layer
│   │   ├── dio_client.dart         # HTTP client configuration
│   │   └── partial_update_api_client.dart
│   ├── repositories/               # Core repositories
│   ├── routes/                     # Navigation & routing
│   │   ├── app_routes.dart         # Route definitions
│   │   └── route_guards.dart       # Route protection
│   ├── services/                   # Core services
│   │   ├── jwt_storage_service.dart # JWT secure storage
│   │   ├── database_service.dart   # Database operations
│   │   ├── sync_service.dart       # Data synchronization
│   │   ├── connectivity_service.dart # Network monitoring
│   │   ├── permission_service.dart # Device permissions
│   │   ├── camera_service.dart     # Camera integration
│   │   ├── gate_check_camera_service.dart # Enhanced camera for gate check
│   │   ├── jwt_qr_service.dart     # JWT-based QR code generation/validation
│   │   ├── gate_check_sync_service.dart # Gate check data synchronization
│   │   ├── location_service.dart   # GPS location
│   │   └── notification_service.dart # Push notifications
│   ├── theme/                      # UI theming
│   │   └── app_theme.dart          # Material design theme
│   └── utils/                      # Utility functions
├── features/                       # Feature modules
│   ├── auth/                       # Authentication feature
│   │   ├── data/
│   │   │   ├── repositories/       # Auth repository implementation
│   │   │   └── services/           # Auth API services
│   │   ├── domain/                 # Auth business logic
│   │   └── presentation/           # Auth UI & BLoC
│   │       ├── blocs/              # Authentication BLoC
│   │       └── pages/              # Auth screens
│   ├── dashboard/                  # Role-based dashboards
│   ├── harvest/                    # Harvest data collection
│   ├── gate_check/                 # Gate security operations
│   │   ├── data/
│   │   │   ├── models/             # Gate check data models
│   │   │   └── repositories/       # Gate check repository implementation
│   │   ├── domain/                 # Gate check business logic
│   │   └── presentation/           # Gate check UI & BLoC
│   │       ├── pages/              # Satpam dashboard & screens
│   │       └── widgets/            # Gate check components
│   ├── monitoring/                 # Data monitoring
│   ├── approval/                   # Approval workflows
│   └── profile/                    # User profile
├── shared/                         # Shared components
│   └── widgets/                    # Reusable UI components
└── main.dart                       # Application entry point
```

## Offline-First Architecture

### Core Principles
The application is designed to function completely offline for extended periods (up to 30 days) while maintaining full functionality.

### Data Flow Architecture
```mermaid
graph TB
    A[UI Layer] --> B[BLoC State Management]
    B --> C[Repository Layer]
    C --> D[Local SQLite Database]
    C --> E[Remote API]
    D --> F[Sync Service]
    F --> E
    E --> G[Server Database]
```

### Key Components

#### 1. Local SQLite Database
```dart
// Core database service with enterprise features
class DatabaseService {
  static Database? _database;
  
  Future<Database> get database async {
    if (_database != null) return _database!;
    _database = await _initializeDatabase();
    return _database!;
  }
  
  // Optimized configuration
  Future<void> _configureDatabase(Database db) async {
    await db.execute('PRAGMA foreign_keys = ON');
    await db.execute('PRAGMA journal_mode = WAL');
    await db.execute('PRAGMA cache_size = -2000'); // 2MB cache
    await db.execute('PRAGMA synchronous = NORMAL');
  }
}
```

#### 2. Sync Service
```dart
class SyncService {
  // Automatic sync when connectivity returns
  void _initializeSync() {
    _syncTimer = Timer.periodic(const Duration(minutes: 5), (_) {
      if (_connectivityService.isOnline && !_isSyncing) {
        _performSync();
      }
    });
  }
  
  // Queue operations for later sync
  Future<void> addToSyncQueue(Map<String, dynamic> operation) async {
    operation['timestamp'] = DateTime.now().toIso8601String();
    _syncQueue.add(operation);
    await _databaseService.insert('sync_queue', operation);
  }
}
```

#### 3. Comprehensive Database Schema
The application includes 20+ optimized tables covering:
- **Authentication & Security**: JWT tokens, user devices, biometric auth
- **Master Data**: Companies, estates, divisions, blocks, employees  
- **Operations**: Harvest records, gate check records, TBS records
- **Synchronization**: Sync queue, conflicts, logs
- **System**: Notifications, activity logs, metrics, settings

### Offline Capabilities
- **Data Collection**: Full CRUD operations in offline mode
- **Authentication**: 30-day JWT offline tokens
- **Business Logic**: Complete workflow execution offline
- **Media**: Photo capture and storage with delayed upload
- **Sync Queue**: Automatic queuing of all offline operations

## JWT Authentication & Security

### Security Architecture

The application implements enterprise-grade JWT authentication with multiple security layers:

#### 1. JWT Token Structure
```dart
class JWTLoginResponse {
  final String accessToken;     // 15-minute expiry
  final String refreshToken;    // 7-day expiry  
  final String offlineToken;    // 30-day expiry
  final String deviceBinding;   // Device security hash
  final bool deviceTrusted;     // Device trust status
}
```

#### 2. Secure Storage Implementation
```dart
class JWTStorageService {
  static const _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(
      encryptedSharedPreferences: true,
      sharedPreferencesName: SecurityConstants.androidSharedPrefsName,
    ),
    iOptions: IOSOptions(
      groupId: SecurityConstants.iosKeychainGroupId,
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );
}
```

#### 3. Device Fingerprinting & Binding
```dart
class DeviceService {
  static Future<DeviceInfo> getDeviceInfo() async {
    final deviceInfoPlugin = DeviceInfoPlugin();
    final deviceId = await _getDeviceId();
    final fingerprint = await _generateFingerprint();
    
    return DeviceInfo(
      deviceId: deviceId,
      fingerprint: fingerprint,
      platform: Platform.isAndroid ? 'ANDROID' : 'IOS',
      // ... other device details
    );
  }
}
```

### Security Features
- **Hardware-Backed Storage**: Android Keystore / iOS Keychain
- **Device Binding**: Cryptographic device fingerprinting
- **Biometric Authentication**: Fingerprint & Face ID integration
- **Token Validation**: Multi-layer JWT payload verification
- **Offline Security**: Secure offline token validation
- **Device Trust Management**: Trusted device recognition

## Database Architecture

### Schema Design

The database schema supports complex enterprise operations with 20+ tables organized into logical groups:

#### Authentication & Security Tables
```sql
-- JWT Tokens management
CREATE TABLE jwt_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_type TEXT NOT NULL,
  token_value TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Device management with security
CREATE TABLE user_devices (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_fingerprint TEXT NOT NULL,
  is_authorized INTEGER NOT NULL DEFAULT 0,
  is_trusted INTEGER NOT NULL DEFAULT 0
);

-- Biometric authentication
CREATE TABLE biometric_auth (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  fingerprint_enabled INTEGER NOT NULL DEFAULT 0,
  face_id_enabled INTEGER NOT NULL DEFAULT 0
);
```

#### Master Data Tables
```sql
-- Hierarchical company structure
CREATE TABLE companies (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'SYNCED'
);

CREATE TABLE estates (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  code TEXT NOT NULL,
  FOREIGN KEY (company_id) REFERENCES companies (id)
);

CREATE TABLE divisions (
  id TEXT PRIMARY KEY,
  estate_id TEXT NOT NULL,
  FOREIGN KEY (estate_id) REFERENCES estates (id)
);
```

#### Operational Tables
```sql
-- Harvest data collection
CREATE TABLE harvest_records (
  id TEXT PRIMARY KEY,
  harvest_number TEXT NOT NULL UNIQUE,
  block_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  total_weight REAL NOT NULL DEFAULT 0.0,
  sync_status TEXT NOT NULL DEFAULT 'PENDING'
);

-- Gate check operations with enhanced offline-first design
CREATE TABLE guest_logs (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  guest_id TEXT NOT NULL,
  name TEXT,
  vehicle_plate TEXT,
  purpose TEXT,
  cargo_type TEXT,
  cargo_qty INTEGER,
  unit TEXT,
  gate_id TEXT NOT NULL,
  action TEXT CHECK(action IN ('entry','exit')),
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  qr_token TEXT,
  status TEXT CHECK(status IN ('valid','invalid')),
  photo_in TEXT,
  photo_out TEXT,
  sync_status TEXT NOT NULL DEFAULT 'PENDING'
);

-- Registered users and vehicles master data
CREATE TABLE registered_users (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  department TEXT,
  vehicle_plate TEXT,
  status TEXT CHECK(status IN ('active','inactive')),
  sync_status TEXT NOT NULL DEFAULT 'SYNCED'
);

-- Comprehensive access logs for all gate activities
CREATE TABLE access_logs (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_type TEXT CHECK(user_type IN ('registered','guest')),
  user_id TEXT,
  name TEXT,
  vehicle_plate TEXT,
  gate_id TEXT NOT NULL,
  action TEXT CHECK(action IN ('entry','exit')),
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  status TEXT CHECK(status IN ('valid','invalid')),
  photo_path TEXT,
  sync_status TEXT NOT NULL DEFAULT 'PENDING'
);
```

### Performance Optimizations
- **Indexed Queries**: Strategic indexes on frequently queried fields
- **WAL Mode**: Write-Ahead Logging for better concurrency
- **Connection Pooling**: Optimized database connection management
- **Cache Configuration**: 2MB cache size for improved performance

## State Management

### BLoC Architecture

The application uses BLoC (Business Logic Component) pattern for comprehensive state management:

#### 1. Authentication BLoC
```dart
class AuthBloc extends Bloc<AuthEvent, AuthState> {
  AuthBloc({
    required AuthRepository authRepository,
    required JWTStorageService storageService,
  }) : super(AuthInitial()) {
    
    // Event handlers
    on<AuthCheckRequested>(_onAuthCheckRequested);
    on<AuthLoginRequested>(_onAuthLoginRequested);
    on<AuthBiometricRequested>(_onAuthBiometricRequested);
    on<AuthOfflineLoginRequested>(_onAuthOfflineLoginRequested);
  }
}
```

#### 2. State Hierarchy
```dart
// Base authentication state
abstract class AuthState extends Equatable {
  const AuthState();
}

class AuthInitial extends AuthState {}
class AuthLoading extends AuthState {}
class AuthAuthenticated extends AuthState {
  final User user;
  final bool deviceTrusted;
  final bool biometricAvailable;
  final bool biometricEnabled;
  final bool isOfflineMode;
}
class AuthUnauthenticated extends AuthState {}
class AuthError extends AuthState {
  final String message;
}
```

### State Management Features
- **Immutable States**: Predictable state transitions
- **Event-Driven**: Clear separation between events and state changes
- **Stream-Based**: Reactive programming with stream listeners
- **Error Handling**: Comprehensive error state management
- **Offline States**: Special handling for offline mode operations

## Dependency Injection

### Service Locator Pattern

The application uses GetIt for dependency injection with layered service registration:

```dart
class ServiceLocator {
  static Future<void> init() async {
    await _registerExternalDependencies();
    await _registerCoreServices();
    await _registerDataSources();
    await _registerRepositories();
    await _registerBlocs();
  }

  static Future<void> _registerCoreServices() async {
    sl.registerLazySingleton<JWTStorageService>(() => JWTStorageService());
    sl.registerLazySingleton<DatabaseService>(() => DatabaseService());
    sl.registerLazySingleton<SyncService>(() => SyncService(
      databaseService: sl<DatabaseService>(),
      connectivityService: sl<ConnectivityService>(),
      jwtStorageService: sl<JWTStorageService>(),
    ));
  }
}
```

### Dependency Graph
```mermaid
graph TD
    A[External Dependencies] --> B[Core Services]
    B --> C[Data Sources]
    C --> D[Repositories]
    D --> E[BLoCs]
    E --> F[UI Components]
```

### Service Categories
- **External Dependencies**: Flutter plugins, cameras, permissions
- **Core Services**: Storage, database, networking, sync
- **Data Sources**: API clients, local data access
- **Repositories**: Business logic abstraction
- **BLoCs**: State management and UI logic

## Configuration Management

### Environment Configuration

The application uses a centralized configuration system:

```dart
class AppConfig {
  // API Configuration
  static const String baseUrl = 'http://localhost:3001/api/v1';
  static const String jwtMobilePrefix = '/auth/jwt/mobile';
  
  // JWT Configuration
  static const Duration jwtAccessTokenExpiry = Duration(minutes: 15);
  static const Duration jwtRefreshTokenExpiry = Duration(days: 7);
  static const Duration jwtOfflineTokenExpiry = Duration(days: 30);
  
  // Role-based permissions
  static const Map<String, List<String>> rolePermissions = {
    'mandor': ['harvest_input', 'harvest_view_own', 'offline_mode'],
    'asisten': ['harvest_approval', 'monitoring_division', 'realtime_notifications'],
    'satpam': ['gate_check', 'qr_scanner', 'offline_mode'],
    // ... other roles
  };
  
  // Feature flags
  static const Map<String, bool> featureFlags = {
    'offline_first': true,
    'biometric_auth': true,
    'jwt_authentication': true,
    'realtime_notifications': true,
  };
}
```

### Configuration Features
- **Environment Variables**: Development vs production settings
- **Role Permissions**: Granular access control per user role
- **Feature Flags**: Enable/disable features dynamically
- **API Endpoints**: Centralized endpoint management
- **Security Settings**: Configurable security parameters

## Network & Connectivity

### Network Management

The application includes sophisticated network handling:

```dart
class ConnectivityService {
  final Connectivity _connectivity;
  StreamSubscription<ConnectivityResult>? _connectivitySubscription;
  
  Stream<NetworkStatus> get networkStatusStream => _networkStatusController.stream;
  
  void _initializeConnectivity() {
    _connectivitySubscription = _connectivity.onConnectivityChanged.listen(
      (ConnectivityResult result) {
        _updateNetworkStatus(result);
      },
    );
  }
}
```

### Network Features
- **Real-time Monitoring**: Continuous connectivity status tracking
- **Automatic Retry**: Smart retry mechanisms for failed requests
- **Offline Queue**: Request queuing during offline periods
- **Bandwidth Optimization**: Efficient data transfer strategies

## Gate Check System (Satpam Role)

### Overview

The Gate Check System is a comprehensive 100% offline-capable security solution designed for palm oil estate gate management. It operates on Android devices without requiring internet connectivity between POS stations, using JWT-based QR codes for guest access and master data validation for registered users.

### Key Features

#### 1. Registration/Entry Point (POS Entry)
- **Guest Registration**: Comprehensive form for visitor data collection
- **Master Data Integration**: Lookup system for registered users and vehicles  
- **JWT QR Generation**: Single-use QR codes with device binding and expiration
- **Photo Documentation**: Entry photos with GPS metadata and timestamps
- **Offline Storage**: All data stored locally in SQLite with sync queue

#### 2. Validation/Checkpoint (Entry/Exit POS)
- **QR Code Scanner**: Real-time QR scanning with JWT validation
- **Master Data Validation**: Quick lookup for registered personnel
- **Photo Capture**: Vehicle, driver, and cargo documentation
- **Access Control**: Gate access logging with comprehensive metadata
- **Status Tracking**: Real-time validation feedback with animations

#### 3. Enhanced Dashboard Interface
- **Real-time Activity Monitoring**: Live gate activity with statistics cards
- **Tabbed Navigation**: Dashboard, Registration, Validation, History views
- **Active Vehicle Tracking**: Current vehicles with entry/exit status
- **Quick Actions**: Common operations accessible via action grid
- **Sync Indicators**: Connection status and sync progress monitoring

### Technical Architecture

#### JWT-Based QR Code Service
```dart
class JWTQRService {
  // Generate secure JWT tokens for guest access
  Future<String> generateGuestToken({
    required String guestId,
    required Map<String, dynamic> payload,
    Duration? validity,
  }) async {
    final deviceInfo = await DeviceService.getDeviceInfo();
    
    final token = JWT({
      'guest_id': guestId,
      'device_binding': deviceInfo.fingerprint,
      'valid_until': validity?.inMilliseconds ?? 
                     DateTime.now().add(Duration(hours: 24)).millisecondsSinceEpoch,
      'usage_limit': 1, // Single use token
      'gate_flow': payload['gateFlow'],
      ...payload,
    });
    
    return token.sign(SecretKey(await _getSigningKey()));
  }
  
  // Validate JWT tokens offline
  Future<QRValidationResult> validateQRToken(String qrData) async {
    try {
      final jwt = JWT.verify(qrData, SecretKey(await _getSigningKey()));
      final payload = jwt.payload;
      
      // Check token validity
      if (payload['valid_until'] < DateTime.now().millisecondsSinceEpoch) {
        return QRValidationResult.expired();
      }
      
      // Check usage limit
      final usageCount = await _getTokenUsageCount(payload['jti']);
      if (usageCount >= (payload['usage_limit'] ?? 1)) {
        return QRValidationResult.usageLimitExceeded();
      }
      
      // Validate device binding
      final currentDevice = await DeviceService.getDeviceInfo();
      if (payload['device_binding'] != currentDevice.fingerprint) {
        return QRValidationResult.deviceMismatch();
      }
      
      return QRValidationResult.valid(payload);
    } catch (e) {
      return QRValidationResult.invalid(e.toString());
    }
  }
}
```

#### Enhanced Camera Service for Gate Check
```dart
class GateCheckCameraService {
  // High-quality photo capture with metadata
  Future<GateCheckPhoto> captureGatePhoto({
    required String sessionId,
    required GateCheckPhotoType type,
    Map<String, dynamic>? metadata,
  }) async {
    final image = await _captureHighQualityPhoto();
    final location = await LocationService.getCurrentLocation();
    
    final photoMetadata = GateCheckPhotoMetadata(
      sessionId: sessionId,
      photoType: type,
      timestamp: DateTime.now(),
      location: GeoLocation.fromPosition(location),
      deviceInfo: await DeviceService.getDeviceInfo(),
      customMetadata: metadata ?? {},
    );
    
    final savedPath = await _savePhotoWithWatermark(image, photoMetadata);
    
    return GateCheckPhoto(
      id: _generatePhotoId(),
      sessionId: sessionId,
      photoType: type,
      filePath: savedPath,
      metadata: photoMetadata,
      syncStatus: SyncStatus.pending,
    );
  }
  
  // Batch photo operations for entry/exit
  Future<List<GateCheckPhoto>> captureEntryExitPhotos({
    required String sessionId,
    required List<GateCheckPhotoType> photoTypes,
  }) async {
    final photos = <GateCheckPhoto>[];
    
    for (final type in photoTypes) {
      final photo = await captureGatePhoto(
        sessionId: sessionId,
        type: type,
      );
      photos.add(photo);
      
      // Add delay between captures for user positioning
      await Future.delayed(Duration(seconds: 2));
    }
    
    return photos;
  }
}
```

#### Enhanced Repository with Offline-First Design
```dart
class EnhancedGateCheckRepository {
  // Guest registration with QR generation
  Future<GuestRegistrationResult> registerGuest(GuestRegistrationData data) async {
    final guestId = _generateGuestId();
    
    // Generate JWT QR token
    final qrToken = await _jwtQRService.generateGuestToken(
      guestId: guestId,
      payload: data.toMap(),
      validity: Duration(hours: 24),
    );
    
    // Save to local database
    final guestLog = GuestLog(
      logId: null, // Auto-increment
      guestId: guestId,
      name: data.name,
      vehiclePlate: data.vehiclePlate,
      purpose: data.purpose,
      cargoType: data.cargoType,
      cargoQty: data.cargoQty,
      unit: data.unit,
      gateId: data.gateId,
      action: GateAction.entry,
      timestamp: DateTime.now(),
      qrToken: qrToken,
      status: ValidationStatus.valid,
      syncStatus: SyncStatus.pending,
    );
    
    await _databaseService.insertGuestLog(guestLog);
    await _addToSyncQueue('guest_registration', guestLog.toMap());
    
    return GuestRegistrationResult.success(
      guestId: guestId,
      qrToken: qrToken,
      guestLog: guestLog,
    );
  }
  
  // QR validation with comprehensive checks
  Future<ValidationResult> validateQRAccess(String qrData, String gateId) async {
    final validationResult = await _jwtQRService.validateQRToken(qrData);
    
    if (!validationResult.isValid) {
      await _logAccessAttempt(
        gateId: gateId,
        status: ValidationStatus.invalid,
        reason: validationResult.reason,
      );
      return ValidationResult.invalid(validationResult.reason);
    }
    
    final payload = validationResult.payload!;
    final guestId = payload['guest_id'];
    
    // Check if token already used
    final existingLog = await _databaseService.getGuestLogByToken(qrData);
    if (existingLog?.status == ValidationStatus.used) {
      return ValidationResult.alreadyUsed();
    }
    
    // Mark token as used and log access
    await _markTokenAsUsed(qrData);
    await _logSuccessfulAccess(guestId, gateId, payload);
    
    return ValidationResult.success(
      guestId: guestId,
      guestData: GuestData.fromMap(payload),
    );
  }
  
  // Comprehensive statistics for dashboard
  Future<GateCheckStatistics> getTodayStatistics(String gateId) async {
    final today = DateTime.now();
    final startOfDay = DateTime(today.year, today.month, today.day);
    
    final stats = await _databaseService.getGateStatistics(
      gateId: gateId,
      startDate: startOfDay,
      endDate: today,
    );
    
    return GateCheckStatistics(
      totalEntries: stats['total_entries'] ?? 0,
      totalExits: stats['total_exits'] ?? 0,
      guestEntries: stats['guest_entries'] ?? 0,
      registeredEntries: stats['registered_entries'] ?? 0,
      activeVehicles: stats['active_vehicles'] ?? 0,
      pendingSyncCount: stats['pending_sync'] ?? 0,
    );
  }
}
```

### Data Models

#### Core Gate Check Models
```dart
// Guest registration data
class GuestLog {
  final int? logId;
  final String guestId;
  final String? name;
  final String? vehiclePlate;
  final String? purpose;
  final String? cargoType;
  final int? cargoQty;
  final String? unit;
  final String gateId;
  final GateAction action;
  final DateTime timestamp;
  final String? qrToken;
  final ValidationStatus status;
  final String? photoIn;
  final String? photoOut;
  final SyncStatus syncStatus;
}

// Registered users master data
class RegisteredUser {
  final String userId;
  final String name;
  final String? department;
  final String? vehiclePlate;
  final UserStatus status;
  final SyncStatus syncStatus;
}

// Access logs for all gate activities
class AccessLog {
  final int? logId;
  final UserType userType;
  final String? userId;
  final String? name;
  final String? vehiclePlate;
  final String gateId;
  final GateAction action;
  final DateTime timestamp;
  final ValidationStatus status;
  final String? photoPath;
  final SyncStatus syncStatus;
}

// QR scan validation result
class QRScanData {
  final String id;
  final String rawData;
  final QRDataType type;
  final ValidationStatus validationStatus;
  final DateTime scannedAt;
  final Map<String, dynamic>? decodedPayload;
  final String? validationMessage;
  final Duration? processingTime;
}
```

### Synchronization Features

- **Background Sync**: Automatic sync when connectivity returns
- **Batch Upload**: Efficient batch processing for photos and data
- **Conflict Resolution**: Server-client data conflict handling  
- **Progress Tracking**: Real-time sync progress indicators
- **Retry Logic**: Exponential backoff for failed sync operations
- **Photo Compression**: Automatic image compression before upload

### Security Features

- **JWT Authentication**: Hardware-backed token generation and validation
- **Device Binding**: Cryptographic device fingerprinting
- **Single-Use Tokens**: QR codes expire after one use
- **Offline Validation**: Complete security validation without internet
- **Photo Watermarking**: Timestamp and location watermarks
- **Audit Logging**: Comprehensive security event logging

### User Interface Features

- **Material Design**: Modern UI following Material 3 guidelines
- **Real-time Feedback**: Instant validation results with animations
- **Photo Capture**: Integrated camera with preview and retake options
- **Search & Filter**: Quick lookup for registered users and vehicles
- **Statistics Dashboard**: Real-time activity monitoring with cards
- **Sync Status**: Visual indicators for connection and sync status

## Device Features

### Biometric Authentication

```dart
class LocalAuthentication {
  Future<bool> authenticateWithBiometric() async {
    try {
      final isAvailable = await _localAuth.canCheckBiometrics;
      if (!isAvailable) return false;
      
      final isAuthenticated = await _localAuth.authenticate(
        localizedReason: AppConfig.biometricReasonText,
        options: AuthenticationOptions(
          biometricOnly: true,
          stickyAuth: true,
        ),
      );
      
      return isAuthenticated;
    } catch (e) {
      return false;
    }
  }
}
```

### Camera Integration

```dart
class CameraService {
  Future<XFile?> captureImage() async {
    try {
      final camera = _cameras.first;
      final controller = CameraController(
        camera,
        ResolutionPreset.high,
        enableAudio: false,
      );
      
      await controller.initialize();
      final image = await controller.takePicture();
      await controller.dispose();
      
      return image;
    } catch (e) {
      throw CameraException('Camera capture failed', e.toString());
    }
  }
}
```

### Location Services

```dart
class LocationService {
  Future<Position> getCurrentLocation() async {
    final hasPermission = await _checkLocationPermission();
    if (!hasPermission) throw LocationPermissionException();
    
    return await Geolocator.getCurrentPosition(
      desiredAccuracy: LocationAccuracy.high,
    );
  }
}
```

## Synchronization System

### Sync Architecture

The synchronization system handles complex offline-to-online data migration:

```dart
class SyncService {
  // Multi-table sync with dependencies
  Future<void> _performSync() async {
    final queuedOperations = await _databaseService.query(
      'sync_queue', 
      orderBy: 'priority ASC, timestamp ASC'
    );
    
    for (final operation in queuedOperations) {
      try {
        await _processSyncOperation(operation);
        await _markOperationComplete(operation['id']);
      } catch (e) {
        await _handleSyncError(operation, e);
      }
    }
  }
  
  // Conflict resolution
  Future<void> _resolveConflicts() async {
    final conflicts = await _databaseService.query('sync_conflicts');
    for (final conflict in conflicts) {
      final resolution = await _determineResolutionStrategy(conflict);
      await _applyResolution(conflict, resolution);
    }
  }
}
```

### Sync Features
- **Priority-Based Sync**: Critical data synced first
- **Conflict Resolution**: Automated and manual conflict handling
- **Batch Operations**: Efficient batch processing
- **Progress Tracking**: Real-time sync progress indicators
- **Error Recovery**: Robust error handling and retry logic

## Performance Optimizations

### Memory Management

```dart
class DatabaseService {
  // Connection pooling
  static Database? _database;
  static final DatabaseService _instance = DatabaseService._internal();
  
  // Optimized queries
  Future<List<Map<String, dynamic>>> query(
    String table, {
    int? limit,
    String? orderBy,
  }) async {
    final db = await database;
    return await db.query(table, limit: limit, orderBy: orderBy);
  }
}
```

### UI Performance

```dart
class AppTheme {
  static final lightTheme = ThemeData(
    // Material 3 design system
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: Colors.green,
      brightness: Brightness.light,
    ),
    // Performance optimizations
    extensions: [
      // Custom theme extensions
    ],
  );
}
```

### Performance Features
- **Lazy Loading**: On-demand data loading
- **Image Caching**: Efficient image memory management  
- **Database Indexes**: Optimized query performance
- **Widget Recycling**: Efficient list view rendering
- **State Management**: Minimal rebuilds with BLoC

## Security Best Practices

### Data Protection

1. **Encryption at Rest**
   - SQLite database encryption
   - Secure storage for sensitive data
   - Encrypted shared preferences

2. **Network Security**
   - Certificate pinning
   - Request signing
   - HTTPS enforcement

3. **Authentication Security**
   - JWT token rotation
   - Device binding validation
   - Biometric authentication

4. **Code Security**
   - Code obfuscation
   - ProGuard configuration
   - Runtime application self-protection (RASP)

### ProGuard Configuration

```proguard
# Flutter specific
-keep class io.flutter.app.** { *; }
-keep class io.flutter.plugin.** { *; }

# JWT Security
-keep class com.auth0.jwt.** { *; }
-keep class dart_jsonwebtoken.** { *; }

# Database Security
-keep class sqflite.** { *; }
-keepclassmembers class * extends sqflite.** { *; }
```

## Testing Strategy

### Testing Architecture

```dart
// Unit Testing
class HarvestBlocTest {
  testWidgets('should emit loading then success when harvest submitted', (tester) async {
    // Arrange
    final mockRepository = MockHarvestRepository();
    final bloc = HarvestBloc(harvestRepository: mockRepository);
    
    // Act
    bloc.add(HarvestSubmitRequested(harvestData));
    
    // Assert
    expectLater(
      bloc.stream,
      emitsInOrder([
        HarvestLoading(),
        HarvestSubmitSuccess(),
      ]),
    );
  });
}
```

### Testing Categories

1. **Unit Tests**
   - Business logic testing
   - Service layer testing
   - Repository testing

2. **Widget Tests**
   - UI component testing
   - User interaction testing
   - State management testing

3. **Integration Tests**
   - End-to-end flow testing
   - Database integration testing
   - API integration testing

4. **Offline Testing**
   - Offline mode functionality
   - Sync process testing
   - Conflict resolution testing

## Development Setup

### Prerequisites

1. **Flutter Development Environment**
   ```bash
   flutter --version  # 3.10.0 or higher
   dart --version     # 3.0.0 or higher
   ```

2. **Android Development**
   ```bash
   # Android Studio with SDK
   # Android SDK 21+ (for minSdkVersion)
   # Build tools 34.0.0
   ```

3. **iOS Development** (macOS only)
   ```bash
   # Xcode 14.0+
   # iOS 11.0+ deployment target
   # CocoaPods
   ```

### Project Setup

```bash
# Clone repository
git clone <repository-url>
cd agrinova/apps/mobile

# Install dependencies
flutter pub get

# Generate code
flutter pub run build_runner build

# Run on device
flutter run --debug
flutter run --release
```

### Build Configuration

```yaml
# pubspec.yaml key dependencies
dependencies:
  flutter_bloc: ^9.1.1          # State management
  sqflite: ^2.3.0              # Local database
  flutter_secure_storage: ^9.0.0 # Secure storage
  dart_jsonwebtoken: ^3.2.0     # JWT handling
  local_auth: ^2.1.7            # Biometric auth
  dio: ^5.3.4                   # HTTP client
  get_it: ^8.2.0                # Dependency injection
```

## Deployment Guide

### Android Deployment

1. **Build Configuration**
   ```gradle
   android {
     compileSdk 36
     minSdkVersion 21
     targetSdk 34
     
     buildTypes {
       release {
         minifyEnabled true
         shrinkResources true
         proguardFiles getDefaultProguardFile('proguard-android-optimize.txt')
       }
     }
   }
   ```

2. **Build Commands**
   ```bash
   # Build APK
   flutter build apk --release
   
   # Build App Bundle
   flutter build appbundle --release
   
   # Build with obfuscation
   flutter build apk --release --obfuscate --split-debug-info=./debug-info
   ```

### iOS Deployment

1. **Xcode Configuration**
   ```ruby
   # ios/Podfile
   platform :ios, '11.0'
   
   target 'Runner' do
     use_frameworks!
     use_modular_headers!
     flutter_install_all_ios_pods File.dirname(File.realpath(__FILE__))
   end
   ```

2. **Build Commands**
   ```bash
   # Build for iOS
   flutter build ios --release
   
   # Build with archive
   flutter build ipa --release
   ```

### Deployment Checklist

- [ ] API endpoints configured for production
- [ ] Authentication keys properly configured
- [ ] Database migration scripts tested
- [ ] ProGuard rules validated
- [ ] Code signing certificates installed
- [ ] App store assets prepared
- [ ] Security testing completed
- [ ] Performance testing completed
- [ ] Offline functionality verified

---

## Conclusion

The Agrinova Flutter mobile application represents a comprehensive enterprise-grade solution with offline-first architecture, robust JWT authentication, and sophisticated data synchronization capabilities. The architecture supports complex business workflows while maintaining excellent performance and security standards.

Key architectural strengths:
- **Scalable Architecture**: Clean separation of concerns with room for growth
- **Enterprise Security**: Multi-layered security with hardware-backed storage
- **Offline Resilience**: Full functionality during extended offline periods
- **Performance Optimized**: Efficient database operations and memory management
- **Developer Friendly**: Clear project structure with comprehensive documentation

The application is designed to meet the demanding requirements of palm oil plantation management while providing an excellent user experience across multiple user roles and operational scenarios.