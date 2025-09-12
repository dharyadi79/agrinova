import 'dart:convert';
import 'package:json_annotation/json_annotation.dart';

part 'gate_check_models.g.dart';

/// Gate Check Direction Enum
enum GateCheckDirection {
  entry('ENTRY'),
  exit('EXIT');

  const GateCheckDirection(this.value);
  final String value;

  @override
  String toString() => value;

  static GateCheckDirection fromString(String value) {
    switch (value.toUpperCase()) {
      case 'ENTRY':
        return GateCheckDirection.entry;
      case 'EXIT':
        return GateCheckDirection.exit;
      default:
        throw ArgumentError('Invalid GateCheckDirection: $value');
    }
  }
}

/// Enhanced Guest Log Model for Gate Check System
@JsonSerializable()
class GuestLog {
  final int? logId;
  final String guestId;
  final String name;
  final String vehiclePlate;
  final String purpose;
  final String cargoType;
  final int? cargoQty;
  final String? unit;
  final String gateId;
  final String action; // 'entry', 'exit'
  final DateTime timestamp;
  final String? qrToken;
  final String status; // 'valid', 'invalid'
  final String? photoIn;
  final String? photoOut;
  final String? vehicleType;
  final String? vehicleCharacteristics;
  final String? destination;
  final String? cargoOwner;
  final String? notes;
  final double? estimatedWeight;
  final double? actualWeight;
  final String? doNumber;
  final String? coordinates;
  final String? deviceId;
  final int? clientTimestamp;
  final String? createdBy;
  final String syncStatus; // 'PENDING', 'SYNCED', 'FAILED'
  final int version;

  const GuestLog({
    this.logId,
    required this.guestId,
    required this.name,
    required this.vehiclePlate,
    required this.purpose,
    required this.cargoType,
    this.cargoQty,
    this.unit,
    required this.gateId,
    required this.action,
    required this.timestamp,
    this.qrToken,
    required this.status,
    this.photoIn,
    this.photoOut,
    this.vehicleType,
    this.vehicleCharacteristics,
    this.destination,
    this.cargoOwner,
    this.notes,
    this.estimatedWeight,
    this.actualWeight,
    this.doNumber,
    this.coordinates,
    this.deviceId,
    this.clientTimestamp,
    this.createdBy,
    this.syncStatus = 'PENDING',
    this.version = 1,
  });

  factory GuestLog.fromJson(Map<String, dynamic> json) => _$GuestLogFromJson(json);
  Map<String, dynamic> toJson() => _$GuestLogToJson(this);

  factory GuestLog.fromDatabase(Map<String, dynamic> map) {
    return GuestLog(
      logId: map['id'] as int?,
      guestId: map['guest_id'] as String,
      name: map['guest_name'] as String,
      vehiclePlate: map['vehicle_plate'] as String,
      purpose: map['guest_purpose'] as String,
      cargoType: 'GUEST', // Default for guest logs
      cargoQty: null,
      unit: null,
      gateId: map['gate_position'] as String,
      action: 'entry', // Default action for guest logs
      timestamp: DateTime.fromMillisecondsSinceEpoch(map['entry_time'] as int),
      qrToken: map['qr_code_data'] as String?,
      status: _mapGuestStatus(map['status'] as String),
      photoIn: map['photo_path'] as String?,
      photoOut: null,
      vehicleType: null,
      vehicleCharacteristics: null,
      destination: map['destination'] as String?,
      cargoOwner: map['guest_company'] as String?,
      notes: map['notes'] as String?,
      estimatedWeight: null,
      actualWeight: null,
      doNumber: null,
      coordinates: null,
      deviceId: null,
      clientTimestamp: map['created_at'] as int?,
      createdBy: map['created_by'] as String?,
      syncStatus: map['sync_status'] as String? ?? 'PENDING',
      version: 1,
    );
  }

  // Helper method to map guest log status to model status
  static String _mapGuestStatus(String guestStatus) {
    switch (guestStatus.toUpperCase()) {
      case 'INSIDE':
        return 'valid';
      case 'EXITED':
        return 'valid';
      case 'CANCELLED':
        return 'invalid';
      default:
        return 'invalid';
    }
  }

  Map<String, dynamic> toDatabase() {
    final now = DateTime.now().millisecondsSinceEpoch;
    return {
      'guest_id': guestId,
      'guest_name': name,
      'guest_company': cargoOwner, // Map cargoOwner to guest_company
      'guest_purpose': purpose,
      'contact_person': null, // Not available in current model
      'driver_name': null, // Not available in current model
      'destination': destination,
      'entry_time': timestamp.millisecondsSinceEpoch,
      'exit_time': null, // Set when guest exits
      'vehicle_plate': vehiclePlate,
      'gate_position': gateId, // Map gateId to gate_position
      'created_by': createdBy,
      'status': status == 'valid' ? 'INSIDE' : 'CANCELLED', // Map status
      'notes': notes,
      'photo_path': photoIn, // Map photoIn to photo_path
      'qr_code_data': qrToken,
      'created_at': now,
      'updated_at': now,
      'synced_at': null,
      'sync_status': syncStatus,
    };
  }

  GuestLog copyWith({
    int? logId,
    String? guestId,
    String? name,
    String? vehiclePlate,
    String? purpose,
    String? cargoType,
    int? cargoQty,
    String? unit,
    String? gateId,
    String? action,
    DateTime? timestamp,
    String? qrToken,
    String? status,
    String? photoIn,
    String? photoOut,
    String? vehicleType,
    String? vehicleCharacteristics,
    String? destination,
    String? cargoOwner,
    String? notes,
    double? estimatedWeight,
    double? actualWeight,
    String? doNumber,
    String? coordinates,
    String? deviceId,
    int? clientTimestamp,
    String? createdBy,
    String? syncStatus,
    int? version,
  }) {
    return GuestLog(
      logId: logId ?? this.logId,
      guestId: guestId ?? this.guestId,
      name: name ?? this.name,
      vehiclePlate: vehiclePlate ?? this.vehiclePlate,
      purpose: purpose ?? this.purpose,
      cargoType: cargoType ?? this.cargoType,
      cargoQty: cargoQty ?? this.cargoQty,
      unit: unit ?? this.unit,
      gateId: gateId ?? this.gateId,
      action: action ?? this.action,
      timestamp: timestamp ?? this.timestamp,
      qrToken: qrToken ?? this.qrToken,
      status: status ?? this.status,
      photoIn: photoIn ?? this.photoIn,
      photoOut: photoOut ?? this.photoOut,
      vehicleType: vehicleType ?? this.vehicleType,
      vehicleCharacteristics: vehicleCharacteristics ?? this.vehicleCharacteristics,
      destination: destination ?? this.destination,
      cargoOwner: cargoOwner ?? this.cargoOwner,
      notes: notes ?? this.notes,
      estimatedWeight: estimatedWeight ?? this.estimatedWeight,
      actualWeight: actualWeight ?? this.actualWeight,
      doNumber: doNumber ?? this.doNumber,
      coordinates: coordinates ?? this.coordinates,
      deviceId: deviceId ?? this.deviceId,
      clientTimestamp: clientTimestamp ?? this.clientTimestamp,
      createdBy: createdBy ?? this.createdBy,
      syncStatus: syncStatus ?? this.syncStatus,
      version: version ?? this.version,
    );
  }
}

/// Registered User Model
@JsonSerializable()
class RegisteredUser {
  final String userId;
  final String name;
  final String? department;
  final String? vehiclePlate;
  final String status; // 'active', 'inactive'
  final String? position;
  final String? phone;
  final String? email;
  final DateTime? lastSeen;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String syncStatus;
  final int version;

  const RegisteredUser({
    required this.userId,
    required this.name,
    this.department,
    this.vehiclePlate,
    required this.status,
    this.position,
    this.phone,
    this.email,
    this.lastSeen,
    required this.createdAt,
    required this.updatedAt,
    this.syncStatus = 'PENDING',
    this.version = 1,
  });

  factory RegisteredUser.fromJson(Map<String, dynamic> json) => _$RegisteredUserFromJson(json);
  Map<String, dynamic> toJson() => _$RegisteredUserToJson(this);

  factory RegisteredUser.fromDatabase(Map<String, dynamic> map) {
    return RegisteredUser(
      userId: map['user_id'] as String,
      name: map['name'] as String,
      department: map['department'] as String?,
      vehiclePlate: map['vehicle_plate'] as String?,
      status: map['status'] as String,
      position: map['position'] as String?,
      phone: map['phone'] as String?,
      email: map['email'] as String?,
      lastSeen: map['last_seen'] != null ? DateTime.fromMillisecondsSinceEpoch(map['last_seen']) : null,
      createdAt: DateTime.fromMillisecondsSinceEpoch(map['created_at'] as int),
      updatedAt: DateTime.fromMillisecondsSinceEpoch(map['updated_at'] as int),
      syncStatus: map['sync_status'] as String? ?? 'PENDING',
      version: map['version'] as int? ?? 1,
    );
  }

  Map<String, dynamic> toDatabase() {
    return {
      'user_id': userId,
      'name': name,
      'department': department,
      'vehicle_plate': vehiclePlate,
      'status': status,
      'position': position,
      'phone': phone,
      'email': email,
      'last_seen': lastSeen?.millisecondsSinceEpoch,
      'created_at': createdAt.millisecondsSinceEpoch,
      'updated_at': updatedAt.millisecondsSinceEpoch,
      'sync_status': syncStatus,
      'version': version,
    };
  }
}

/// Access Log Model
@JsonSerializable()
class AccessLog {
  final int? logId;
  final String userType; // 'registered', 'guest'
  final String? userId;
  final String name;
  final String? vehiclePlate;
  final String gateId;
  final String action; // 'entry', 'exit'
  final DateTime timestamp;
  final String status; // 'valid', 'invalid'
  final String? photoPath;
  final String? validationNotes;
  final String? coordinates;
  final String? deviceId;
  final String? createdBy;
  final String? username; // Username of logged-in user for audit trails
  final DateTime createdAt;
  final String syncStatus;
  final int version;

  const AccessLog({
    this.logId,
    required this.userType,
    this.userId,
    required this.name,
    this.vehiclePlate,
    required this.gateId,
    required this.action,
    required this.timestamp,
    required this.status,
    this.photoPath,
    this.validationNotes,
    this.coordinates,
    this.deviceId,
    this.createdBy,
    this.username,
    required this.createdAt,
    this.syncStatus = 'PENDING',
    this.version = 1,
  });

  factory AccessLog.fromJson(Map<String, dynamic> json) => _$AccessLogFromJson(json);
  Map<String, dynamic> toJson() => _$AccessLogToJson(this);

  factory AccessLog.fromDatabase(Map<String, dynamic> map) {
    return AccessLog(
      logId: map['log_id'] as int?,
      userType: map['user_type'] as String,
      userId: map['user_id'] as String?,
      name: map['name'] as String,
      vehiclePlate: map['vehicle_plate'] as String?,
      gateId: map['gate_id'] as String,
      action: map['action'] as String,
      timestamp: DateTime.fromMillisecondsSinceEpoch(map['timestamp'] as int),
      status: map['status'] as String,
      photoPath: map['photo_path'] as String?,
      validationNotes: map['validation_notes'] as String?,
      coordinates: map['coordinates'] as String?,
      deviceId: map['device_id'] as String?,
      createdBy: map['created_by'] as String?,
      username: map['username'] as String?,
      createdAt: DateTime.fromMillisecondsSinceEpoch(map['created_at'] as int),
      syncStatus: map['sync_status'] as String? ?? 'PENDING',
      version: map['version'] as int? ?? 1,
    );
  }

  Map<String, dynamic> toDatabase() {
    return {
      'log_id': logId,
      'user_type': userType,
      'user_id': userId,
      'name': name,
      'vehicle_plate': vehiclePlate,
      'gate_id': gateId,
      'action': action,
      'timestamp': timestamp.millisecondsSinceEpoch,
      'status': status,
      'photo_path': photoPath,
      'validation_notes': validationNotes,
      'coordinates': coordinates,
      'device_id': deviceId,
      'created_by': createdBy,
      'username': username,
      'created_at': createdAt.millisecondsSinceEpoch,
      'sync_status': syncStatus,
      'version': version,
    };
  }
}

/// Gate Check Stats Model
@JsonSerializable()
class GateCheckStats {
  final String gateId;
  final DateTime date;
  final int vehiclesInside;
  final int todayEntries;
  final int todayExits;
  final int pendingExit;
  final double averageLoadTime;
  final double complianceRate;
  final double totalWeightIn;
  final double totalWeightOut;
  final int violationCount;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String syncStatus;

  const GateCheckStats({
    required this.gateId,
    required this.date,
    required this.vehiclesInside,
    required this.todayEntries,
    required this.todayExits,
    required this.pendingExit,
    required this.averageLoadTime,
    required this.complianceRate,
    required this.totalWeightIn,
    required this.totalWeightOut,
    required this.violationCount,
    required this.createdAt,
    required this.updatedAt,
    this.syncStatus = 'PENDING',
  });

  factory GateCheckStats.fromJson(Map<String, dynamic> json) => _$GateCheckStatsFromJson(json);
  Map<String, dynamic> toJson() => _$GateCheckStatsToJson(this);

  factory GateCheckStats.fromDatabase(Map<String, dynamic> map) {
    return GateCheckStats(
      gateId: map['gate_id'] as String,
      date: DateTime.fromMillisecondsSinceEpoch(map['date'] as int),
      vehiclesInside: map['vehicles_inside'] as int,
      todayEntries: map['today_entries'] as int,
      todayExits: map['today_exits'] as int,
      pendingExit: map['pending_exit'] as int,
      averageLoadTime: map['average_load_time'] as double,
      complianceRate: map['compliance_rate'] as double,
      totalWeightIn: map['total_weight_in'] as double,
      totalWeightOut: map['total_weight_out'] as double,
      violationCount: map['violation_count'] as int,
      createdAt: DateTime.fromMillisecondsSinceEpoch(map['created_at'] as int),
      updatedAt: DateTime.fromMillisecondsSinceEpoch(map['updated_at'] as int),
      syncStatus: map['sync_status'] as String? ?? 'PENDING',
    );
  }

  Map<String, dynamic> toDatabase() {
    return {
      'gate_id': gateId,
      'date': date.millisecondsSinceEpoch,
      'vehicles_inside': vehiclesInside,
      'today_entries': todayEntries,
      'today_exits': todayExits,
      'pending_exit': pendingExit,
      'average_load_time': averageLoadTime,
      'compliance_rate': complianceRate,
      'total_weight_in': totalWeightIn,
      'total_weight_out': totalWeightOut,
      'violation_count': violationCount,
      'created_at': createdAt.millisecondsSinceEpoch,
      'updated_at': updatedAt.millisecondsSinceEpoch,
      'sync_status': syncStatus,
    };
  }
}

/// QR Scan Data Model (for JWT-based QR codes)
@JsonSerializable()
class QRScanData {
  final String guestId;
  final String name;
  final String vehiclePlate;
  final String purpose;
  final String cargoType;
  final int? cargoQty;
  final String? unit;
  final String? vehicleType;
  final String? destination;
  final String? cargoOwner;
  final double? estimatedWeight;
  final String? doNumber;
  final DateTime issuedAt;
  final DateTime expiresAt;
  final String issuer;
  final String? notes;

  const QRScanData({
    required this.guestId,
    required this.name,
    required this.vehiclePlate,
    required this.purpose,
    required this.cargoType,
    this.cargoQty,
    this.unit,
    this.vehicleType,
    this.destination,
    this.cargoOwner,
    this.estimatedWeight,
    this.doNumber,
    required this.issuedAt,
    required this.expiresAt,
    required this.issuer,
    this.notes,
  });

  factory QRScanData.fromJson(Map<String, dynamic> json) => _$QRScanDataFromJson(json);
  Map<String, dynamic> toJson() => _$QRScanDataToJson(this);

  factory QRScanData.fromJWTPayload(Map<String, dynamic> payload) {
    return QRScanData(
      guestId: payload['guest_id'] as String,
      name: payload['name'] as String,
      vehiclePlate: payload['vehicle_plate'] as String,
      purpose: payload['purpose'] as String,
      cargoType: payload['cargo_type'] as String,
      cargoQty: payload['cargo_qty'] as int?,
      unit: payload['unit'] as String?,
      vehicleType: payload['vehicle_type'] as String?,
      destination: payload['destination'] as String?,
      cargoOwner: payload['cargo_owner'] as String?,
      estimatedWeight: payload['estimated_weight'] as double?,
      doNumber: payload['do_number'] as String?,
      issuedAt: DateTime.fromMillisecondsSinceEpoch(payload['iat'] * 1000),
      expiresAt: DateTime.fromMillisecondsSinceEpoch(payload['exp'] * 1000),
      issuer: payload['iss'] as String,
      notes: payload['notes'] as String?,
    );
  }

  Map<String, dynamic> toJWTPayload() {
    final now = DateTime.now();
    return {
      'guest_id': guestId,
      'name': name,
      'vehicle_plate': vehiclePlate,
      'purpose': purpose,
      'cargo_type': cargoType,
      'cargo_qty': cargoQty,
      'unit': unit,
      'vehicle_type': vehicleType,
      'destination': destination,
      'cargo_owner': cargoOwner,
      'estimated_weight': estimatedWeight,
      'do_number': doNumber,
      'iat': now.millisecondsSinceEpoch ~/ 1000,
      'exp': expiresAt.millisecondsSinceEpoch ~/ 1000,
      'iss': issuer,
      'notes': notes,
    };
  }

  bool get isExpired => DateTime.now().isAfter(expiresAt);
  bool get isValid => DateTime.now().isBefore(expiresAt) && DateTime.now().isAfter(issuedAt);
}

/// Gate Check Form Data (for UI binding)
class GateCheckFormData {
  String posNumber;
  String driverName;
  String vehiclePlate;
  String vehicleType;
  String? vehicleCharacteristics;
  String destination;
  String loadType;
  double loadVolume;
  String loadOwner;
  double? estimatedWeight;
  double? actualWeight;
  String? doNumber;
  String? notes;
  List<String> photos;

  GateCheckFormData({
    this.posNumber = '',
    this.driverName = '',
    this.vehiclePlate = '',
    this.vehicleType = '',
    this.vehicleCharacteristics,
    this.destination = '',
    this.loadType = '',
    this.loadVolume = 0.0,
    this.loadOwner = '',
    this.estimatedWeight,
    this.actualWeight,
    this.doNumber,
    this.notes,
    this.photos = const [],
  });

  // Getters for compatibility with dialog usage
  String? get guestName => driverName.isNotEmpty ? driverName : null;
  String? get guestCompany => loadOwner.isNotEmpty ? loadOwner : null;
  String? get purposeOfVisit => destination.isNotEmpty ? destination : null;

  bool get isValid {
    final baseFieldsValid = posNumber.isNotEmpty &&
        driverName.isNotEmpty &&
        vehiclePlate.isNotEmpty &&
        vehicleType.isNotEmpty &&
        destination.isNotEmpty &&
        loadType.isNotEmpty &&
        loadOwner.isNotEmpty;
    
    // Special validation for "Kosong" load type - volume is not required
    final isEmptyLoad = loadType == 'Kosong';
    final volumeValid = isEmptyLoad || loadVolume > 0;
    
    return baseFieldsValid && volumeValid;
  }

  Map<String, dynamic> toMap() {
    return {
      'pos_number': posNumber,
      'driver_name': driverName,
      'vehicle_plate': vehiclePlate,
      'vehicle_type': vehicleType,
      'vehicle_characteristics': vehicleCharacteristics,
      'destination': destination,
      'load_type': loadType,
      'load_volume': loadVolume,
      'load_owner': loadOwner,
      'estimated_weight': estimatedWeight,
      'actual_weight': actualWeight,
      'do_number': doNumber,
      'notes': notes,
      'photos': jsonEncode(photos),
    };
  }

  void clear() {
    // Keep posNumber intact when clearing form - it should come from POS settings
    driverName = '';
    vehiclePlate = '';
    vehicleType = '';
    vehicleCharacteristics = null;
    destination = '';
    loadType = '';
    loadVolume = 0.0;
    loadOwner = '';
    estimatedWeight = null;
    actualWeight = null;
    doNumber = null;
    notes = null;
    photos = [];
  }

  /// Set posNumber from POS settings
  void setPosNumber(String pos) {
    posNumber = pos;
  }
}

/// Constants for Gate Check System
class GateCheckConstants {
  // Actions
  static const String actionEntry = 'entry';
  static const String actionExit = 'exit';

  // Status
  static const String statusValid = 'valid';
  static const String statusInvalid = 'invalid';
  static const String statusPending = 'pending';
  static const String statusApproved = 'approved';
  static const String statusRejected = 'rejected';

  // User Types
  static const String userTypeRegistered = 'registered';
  static const String userTypeGuest = 'guest';

  // Sync Status
  static const String syncPending = 'PENDING';
  static const String syncSynced = 'SYNCED';
  static const String syncFailed = 'FAILED';
  static const String syncConflict = 'CONFLICT';

  // Vehicle Types (Indonesian)
  static const List<String> vehicleTypes = [
    'Truk',
    'Mobil',
    'Van',
    'Motor',
    'Bus',
    'Lainnya',
  ];

  // Load Types (Indonesian)
  static const List<String> loadTypes = [
    'Kelapa Sawit',
    'Kosong',
    'Muatan Umum',
    'BBM',
    'Peralatan',
    'Lainnya',
  ];

  // Units (Indonesian)
  static const List<String> units = [
    'Kg',
    'Ton',
    'Liter',
    'Unit',
    'Buah',
  ];
}