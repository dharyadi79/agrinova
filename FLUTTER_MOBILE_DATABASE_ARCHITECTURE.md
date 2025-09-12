# Agrinova Flutter Mobile Database Architecture

## Overview

The Agrinova Flutter mobile application uses an **offline-first SQLite database** designed to support palm oil plantation operations with full offline capabilities. The database architecture prioritizes data integrity, sync reliability, and role-based access while maintaining optimal performance on mobile devices.

## Key Design Principles

### 1. Offline-First Architecture
- **Full Offline Operation**: All core features work without internet connectivity
- **30-Day Offline JWT Validity**: Extended offline authentication support
- **Local Data Persistence**: Complete data storage in SQLite with Flutter Secure Storage
- **Automatic Sync**: Background synchronization when connectivity is restored

### 2. Enterprise-Grade Security
- **JWT Authentication**: Standard token-based authentication with device binding
- **Hardware-Backed Storage**: Android Keystore/iOS Keychain integration
- **Biometric Authentication**: Fingerprint and Face ID support
- **Device Fingerprinting**: Multi-factor device identification
- **Security Event Logging**: Comprehensive audit trails

### 3. Sync-First Design
- **Conflict Resolution**: Automated and manual conflict handling
- **Version Control**: Local and server version tracking
- **Dependency Management**: Operation ordering for data consistency
- **Retry Logic**: Intelligent retry mechanisms with exponential backoff

### 4. Role-Based Data Access
- **Mandor**: Harvest input and employee management
- **Asisten**: Harvest approval and division monitoring
- **Satpam**: Gate check operations and QR scanning
- **Manager**: Multi-estate monitoring and reporting
- **Area Manager**: Multi-company oversight

## Database Schema Structure

### Authentication & Security Layer
```sql
-- Core authentication with enhanced JWT support
users, jwt_tokens, user_devices, biometric_auth, offline_auth, security_events

-- Features:
- Multi-device support per user
- JWT token lifecycle management
- Biometric template storage (hashed)
- Offline authentication fallback
- Security event auditing
```

### Master Data Layer
```sql
-- Hierarchical organizational structure
companies → estates → divisions → blocks
employees (company-level workforce)

-- Features:
- Geographic data (GPS coordinates)
- Hierarchical relationships
- Multi-assignment support
- Sync status tracking
```

### User Assignment Layer
```sql
-- Multi-assignment capabilities
user_estates (Manager → multiple estates)
user_divisions (Asisten → multiple divisions)  
area_manager_companies (Area Manager → multiple companies)

-- Features:
- Dynamic assignment management
- Permission-based access control
- Hierarchical reporting structure
```

### Operational Data Layer

#### Harvest Operations (Mandor Role)
```sql
harvest_records → harvest_employees → tbs_records

-- Features:
- GPS-tagged harvest locations
- Photo attachment support
- Quality assessment data
- Employee productivity tracking
- Approval workflow integration
```

#### Gate Check Operations (Satpam Role)  
```sql
guest_logs → registered_users → access_logs → qr_scan_data

-- Enhanced offline-first gate check features:
- JWT-based QR code validation (100% offline)
- Guest registration with single-use tokens
- Master data integration for registered users
- Photo documentation with GPS metadata
- Comprehensive access logging and audit trails
- Real-time statistics and activity monitoring
```

### Sync Management Layer
```sql
-- Comprehensive sync infrastructure
sync_queue → sync_conflicts → sync_logs

-- Features:
- Operation dependency tracking
- Conflict detection and resolution
- Performance monitoring
- Retry logic with backoff
```

### Gate Check Database Schema (Enhanced)

#### Core Gate Check Tables
```sql
-- Guest registration and logs with JWT QR tokens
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
  status TEXT CHECK(status IN ('valid','invalid','used')),
  photo_in TEXT,
  photo_out TEXT,
  sync_status TEXT NOT NULL DEFAULT 'PENDING',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Registered users and vehicles master data
CREATE TABLE registered_users (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  department TEXT,
  vehicle_plate TEXT,
  status TEXT CHECK(status IN ('active','inactive')),
  sync_status TEXT NOT NULL DEFAULT 'SYNCED',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
  sync_status TEXT NOT NULL DEFAULT 'PENDING',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- QR scan data and validation history
CREATE TABLE qr_scan_data (
  id TEXT PRIMARY KEY,
  raw_data TEXT NOT NULL,
  data_type TEXT CHECK(data_type IN ('JWT_TOKEN','LEGACY_QR','VEHICLE_PLATE')),
  validation_status TEXT CHECK(validation_status IN ('valid','invalid','expired','used')),
  scanned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  decoded_payload TEXT, -- JSON payload from JWT
  validation_message TEXT,
  processing_time_ms INTEGER,
  user_id TEXT,
  gate_id TEXT,
  sync_status TEXT NOT NULL DEFAULT 'PENDING'
);
```

#### Gate Check Indexes for Performance
```sql
-- Guest logs indexes
CREATE INDEX idx_guest_logs_guest_id ON guest_logs(guest_id);
CREATE INDEX idx_guest_logs_vehicle_plate ON guest_logs(vehicle_plate);
CREATE INDEX idx_guest_logs_gate_id_timestamp ON guest_logs(gate_id, timestamp);
CREATE INDEX idx_guest_logs_sync_status ON guest_logs(sync_status);

-- Registered users indexes  
CREATE INDEX idx_registered_users_vehicle_plate ON registered_users(vehicle_plate);
CREATE INDEX idx_registered_users_name ON registered_users(name);

-- Access logs indexes
CREATE INDEX idx_access_logs_gate_id_timestamp ON access_logs(gate_id, timestamp);
CREATE INDEX idx_access_logs_vehicle_plate ON access_logs(vehicle_plate);
CREATE INDEX idx_access_logs_sync_status ON access_logs(sync_status);

-- QR scan data indexes
CREATE INDEX idx_qr_scan_data_scanned_at ON qr_scan_data(scanned_at);
CREATE INDEX idx_qr_scan_data_validation_status ON qr_scan_data(validation_status);
CREATE INDEX idx_qr_scan_data_gate_id ON qr_scan_data(gate_id);
```

#### Gate Check Views for Reporting
```sql
-- Today's gate activity summary
CREATE VIEW todays_gate_activity AS
SELECT 
    gate_id,
    COUNT(*) as total_activities,
    SUM(CASE WHEN action = 'entry' THEN 1 ELSE 0 END) as total_entries,
    SUM(CASE WHEN action = 'exit' THEN 1 ELSE 0 END) as total_exits,
    COUNT(DISTINCT vehicle_plate) as unique_vehicles,
    SUM(CASE WHEN user_type = 'guest' THEN 1 ELSE 0 END) as guest_activities,
    SUM(CASE WHEN user_type = 'registered' THEN 1 ELSE 0 END) as registered_activities
FROM access_logs 
WHERE DATE(timestamp) = DATE('now')
GROUP BY gate_id;

-- Active vehicles currently in estate
CREATE VIEW active_vehicles AS
SELECT 
    vehicle_plate,
    name as driver_name,
    gate_id as entry_gate,
    MIN(timestamp) as entry_time,
    user_type
FROM access_logs 
WHERE action = 'entry' 
  AND vehicle_plate NOT IN (
    SELECT vehicle_plate FROM access_logs e 
    WHERE e.action = 'exit' 
      AND e.timestamp > access_logs.timestamp
  )
GROUP BY vehicle_plate
ORDER BY entry_time DESC;

-- QR validation statistics
CREATE VIEW qr_validation_stats AS
SELECT 
    DATE(scanned_at) as scan_date,
    gate_id,
    data_type,
    validation_status,
    COUNT(*) as scan_count,
    AVG(processing_time_ms) as avg_processing_time
FROM qr_scan_data 
GROUP BY DATE(scanned_at), gate_id, data_type, validation_status;
```

### System & Monitoring Layer
```sql
-- Application infrastructure
notifications, user_activity_logs, system_metrics, app_settings

-- Features:
- Local notification management
- User behavior tracking
- Performance metrics collection
- Configurable app settings
```

## Technical Implementation

### Database Service Architecture

```dart
class EnhancedDatabaseService {
  // Singleton pattern for database access
  static EnhancedDatabaseService _instance = EnhancedDatabaseService._internal();
  factory EnhancedDatabaseService() => _instance;
  
  // Core Features:
  - SQLite with WAL mode for performance
  - Foreign key constraints for integrity
  - Comprehensive indexing strategy
  - Transaction support for atomicity
  - Automatic migration handling
}
```

### Key Features

#### 1. JWT Token Management
```dart
// Store JWT tokens with device binding
await dbService.storeJWTToken(
  userId: userId,
  tokenType: 'ACCESS', // ACCESS, REFRESH, OFFLINE
  tokenHash: tokenHash,
  deviceId: deviceId,
  deviceFingerprint: fingerprint,
  expiresAt: expiryDate,
);

// Retrieve valid tokens
final token = await dbService.getValidJWTToken(userId, 'OFFLINE');
```

#### 2. Offline-First Data Operations
```dart
// Create harvest record (works offline)
final harvestId = await dbService.createHarvestRecord({
  'block_id': blockId,
  'mandor_id': userId,
  'harvest_date': DateTime.now().millisecondsSinceEpoch,
  'total_tbs': tbsCount,
  'total_weight': totalWeight,
  'coordinates': jsonEncode(gpsCoords),
  'photo_paths': jsonEncode(photoPaths),
});

// Automatically queued for sync when online
```

#### 3. Conflict Resolution
```dart
// Automatic conflict detection
await dbService.createSyncConflict(
  tableName: 'harvest_records',
  recordId: localRecordId,
  serverRecordId: serverRecordId,
  localData: localRecord,
  serverData: serverRecord,
  conflictType: 'VERSION_MISMATCH',
  userId: userId,
);

// Get conflicts requiring resolution
final conflicts = await dbService.getPendingConflicts(userId: userId);
```

#### 4. Security Event Logging
```dart
// Log security events
await dbService.logSecurityEvent(
  userId: userId,
  eventType: 'LOGIN_SUCCESS',
  severity: 'LOW',
  description: 'User logged in successfully',
  metadata: {'device': deviceInfo, 'location': gpsCoords},
);
```

## Performance Optimization

### Indexing Strategy

#### Authentication Indexes
- `idx_users_user_id`, `idx_users_username` - Fast user lookups
- `idx_jwt_tokens_expires_at` - Token expiration queries
- `idx_user_devices_device_id` - Device authorization checks

#### Operational Indexes  
- `idx_harvest_records_harvest_date` - Date-based harvest queries
- `idx_harvest_records_sync_status` - Sync operation filtering
- `idx_gate_check_records_vehicle_plate` - Vehicle tracking
- `idx_gate_check_records_entry_time` - Time-based queries

#### Sync Indexes
- `idx_sync_queue_priority` - Priority-based sync processing
- `idx_sync_conflicts_status` - Conflict resolution queries

### Database Configuration
```sql
PRAGMA foreign_keys = ON;           -- Data integrity
PRAGMA journal_mode = WAL;          -- Write-Ahead Logging
PRAGMA synchronous = NORMAL;        -- Balanced performance
PRAGMA cache_size = 10000;          -- 10MB cache
PRAGMA temp_store = MEMORY;         -- Memory temp tables
```

### Query Optimization

#### Complex Views for Performance
```sql
-- Pre-computed user details with assignments
CREATE VIEW user_details_view AS
SELECT u.user_id, u.full_name, u.role, c.name as company_name,
       GROUP_CONCAT(DISTINCT e.name) as assigned_estates
FROM users u
LEFT JOIN companies c ON u.company_id = c.company_id
LEFT JOIN user_estates ue ON u.user_id = ue.user_id
LEFT JOIN estates e ON ue.estate_id = e.estate_id
GROUP BY u.user_id;

-- Sync status overview for monitoring
CREATE VIEW sync_status_overview AS
SELECT table_name,
       COUNT(*) as total_records,
       SUM(CASE WHEN sync_status = 'PENDING' THEN 1 ELSE 0 END) as pending_sync
FROM harvest_records
UNION ALL
SELECT table_name FROM gate_check_records;
```

## Sync Architecture

### Sync Queue Management

#### Priority System
- **Priority 1 (Low)**: Master data updates
- **Priority 2 (Normal)**: Operational data (harvest, gate check)  
- **Priority 3 (High)**: Security events, conflicts
- **Priority 4 (Urgent)**: Critical system events

#### Dependency Resolution
```dart
// Operations with dependencies
{
  "operation_id": "uuid",
  "operation_type": "CREATE",
  "table_name": "harvest_records", 
  "dependencies": ["master_data_sync", "user_auth_verify"],
  "data": {...}
}
```

#### Retry Logic
- **Exponential Backoff**: 1min → 5min → 15min → 1hour
- **Max Retries**: 3 attempts per operation
- **Network Awareness**: Pause sync on poor connectivity

### Conflict Resolution Strategies

#### Automatic Resolution
- **Server Wins**: Master data updates
- **Local Wins**: User-generated content with valid timestamps
- **Merge**: Non-conflicting field updates

#### Manual Resolution
- **Version Mismatch**: Present both versions to user
- **Data Conflicts**: Field-level conflict resolution UI
- **Constraint Violations**: Data validation and correction

## Security Architecture

### Data Protection Layers

#### Level 1: Device Security
- **Hardware Keystore**: Android Keystore/iOS Keychain
- **Biometric Authentication**: Hardware-backed verification
- **Device Binding**: Multi-factor device identification

#### Level 2: Application Security
- **JWT Token Management**: Secure token lifecycle
- **Encrypted Storage**: Sensitive data encryption
- **Session Management**: Automatic session timeout

#### Level 3: Database Security  
- **Field-Level Encryption**: Sensitive PII encryption
- **Audit Logging**: All data access logged
- **Access Control**: Role-based data filtering

### Security Event Types
- **Authentication**: Login, logout, token refresh
- **Authorization**: Permission checks, access violations  
- **Data Access**: CRUD operations on sensitive data
- **System**: App crashes, security policy violations
- **Biometric**: Fingerprint/Face ID usage

## Monitoring & Analytics

### Performance Metrics
```dart
// Database performance monitoring
{
  "query_response_time": "average_ms",
  "sync_operation_duration": "seconds", 
  "conflict_resolution_rate": "percentage",
  "storage_usage": "mb",
  "battery_impact": "percentage"
}
```

### Sync Metrics
```dart
// Sync operation analytics
{
  "records_synced_per_session": "count",
  "conflicts_detected": "count",
  "auto_resolution_rate": "percentage",
  "network_data_usage": "kb",
  "offline_duration": "hours"
}
```

### User Activity Metrics
```dart
// User behavior analytics
{
  "feature_usage": "frequency",
  "offline_usage_pattern": "hours_per_day",
  "error_rates": "per_feature",
  "performance_issues": "count"
}
```

## Role-Specific Features

### Mandor (Field Supervisor)
- **Harvest Input**: GPS-tagged harvest recording
- **Employee Management**: Worker assignment and tracking
- **Quality Assessment**: TBS quality evaluation
- **Photo Documentation**: Harvest condition photos
- **Offline Priority**: Full offline operation capability

### Asisten (Assistant Manager)  
- **Approval Workflow**: Multi-criteria harvest approval
- **Division Monitoring**: Cross-division oversight
- **Quality Control**: Harvest validation and corrections
- **Notification System**: Real-time approval alerts
- **Multi-Assignment**: Multiple division management

### Satpam (Security Guard)
- **Enhanced Gate Check System**: 100% offline JWT-based access control
- **Guest Registration**: Comprehensive visitor data collection with QR generation
- **QR Scanning & Validation**: Single-use JWT token validation offline
- **Master Data Integration**: Quick lookup for registered users and vehicles
- **Photo Documentation**: Entry/exit photos with GPS and timestamp watermarking
- **Real-time Statistics**: Live activity monitoring with sync status indicators
- **Access Control**: Comprehensive logging for all gate activities

### Manager & Area Manager
- **Multi-Estate Monitoring**: Cross-estate visibility
- **Performance Analytics**: KPI tracking and reporting
- **Exception Management**: Issue identification and resolution
- **Resource Allocation**: Estate and division optimization
- **Strategic Oversight**: Long-term planning support

## Implementation Guide

### 1. Database Initialization
```dart
// Initialize enhanced database service
final dbService = EnhancedDatabaseService();
await dbService.database; // Creates/migrates database

// Verify initialization
final stats = await dbService.getDatabaseStats();
print('Database initialized: ${stats.keys.length} tables');
```

### 2. User Authentication Setup
```dart
// Store user authentication data
await dbService.storeJWTToken(
  userId: loginResponse.userId,
  tokenType: 'ACCESS',
  tokenHash: sha256.convert(utf8.encode(accessToken)).toString(),
  deviceId: await DeviceService.getDeviceId(),
  deviceFingerprint: await DeviceService.getFingerprint(),
  expiresAt: DateTime.now().add(Duration(minutes: 15)),
);
```

### 3. Operational Data Management
```dart
// Mandor: Create harvest record
final harvestId = await dbService.createHarvestRecord({
  'block_id': selectedBlock.blockId,
  'mandor_id': currentUser.userId,
  'harvest_date': selectedDate.millisecondsSinceEpoch,
  'coordinates': jsonEncode(currentLocation),
  // ... other harvest data
});

// Satpam: Register guest with JWT QR generation
final registrationResult = await dbService.registerGuest({
  'guest_id': generateGuestId(),
  'name': guestForm.name,
  'vehicle_plate': guestForm.vehiclePlate,
  'purpose': guestForm.purpose,
  'cargo_type': guestForm.cargoType,
  'cargo_qty': guestForm.cargoQty,
  'unit': guestForm.unit,
  'gate_id': currentGateId,
  'device_binding': await DeviceService.getFingerprint(),
});

// Validate QR access with comprehensive checks
final validationResult = await dbService.validateQRAccess(
  qrData: scannedQRData,
  gateId: currentGateId,
  deviceFingerprint: await DeviceService.getFingerprint(),
);

// Log access attempt with photo documentation
final accessLog = await dbService.logGateAccess({
  'user_type': validationResult.userType,
  'user_id': validationResult.userId,
  'vehicle_plate': validationResult.vehiclePlate,
  'gate_id': currentGateId,
  'action': 'entry',
  'status': validationResult.status,
  'photo_path': capturedPhoto.filePath,
  'metadata': jsonEncode(validationResult.metadata),
});
```

### 4. Sync Management
```dart
// Process pending sync operations
final pendingOps = await dbService.getPendingSyncOperations(limit: 20);
for (final op in pendingOps) {
  try {
    await syncService.processOperation(op);
    await dbService.markSyncOperationCompleted(op['operation_id']);
  } catch (e) {
    await dbService.markSyncOperationFailed(op['operation_id'], e.toString());
  }
}
```

### 5. Conflict Resolution
```dart  
// Handle sync conflicts
final conflicts = await dbService.getPendingConflicts(userId: userId);
for (final conflict in conflicts) {
  if (conflict['auto_resolvable'] == 1) {
    await conflictResolver.autoResolve(conflict);
  } else {
    await showConflictResolutionUI(conflict);
  }
}
```

## Testing Strategy

### Unit Tests
- Database operations (CRUD)
- Sync queue management
- Conflict detection logic
- Security event logging

### Integration Tests  
- End-to-end sync workflows
- Multi-user scenarios
- Network interruption handling
- Performance under load

### Performance Tests
- Large dataset operations
- Concurrent user simulation
- Memory usage monitoring
- Battery impact assessment

This comprehensive database architecture provides the foundation for a robust, secure, and performant offline-first mobile application for palm oil plantation management.