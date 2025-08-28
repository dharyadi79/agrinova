/**
 * Comprehensive TypeScript Type Definitions for Agrinova Mobile
 * Supports offline-first architecture and domain-driven design
 */

// Re-export all domain entities
export * from '../domains/panen/entities/PanenEntity';
export * from '../domains/gatecheck/entities/GateCheckEntity';
export * from '../domains/approval/entities/ApprovalEntity';

// Base Types
export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface OfflineEntity extends BaseEntity {
  isOnline: boolean;
  syncedAt: string | null;
  conflictResolved: boolean;
  deviceId: string;
}

// User Management Types
export type UserRole = 'MANDOR' | 'ASISTEN' | 'SATPAM' | 'MANAGER' | 'AREA_MANAGER';

export interface User extends BaseEntity {
  email: string;
  name: string;
  role: UserRole;
  companyId: string;
  estateId: string;
  divisiId?: string;
  blokId?: string;
  isActive: boolean;
  permissions: UserPermission[];
}

export interface UserPermission {
  resource: string;
  actions: ('CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'APPROVE')[];
  conditions?: Record<string, any>;
}

// Authentication Types
export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
  biometric?: boolean;
}

export interface AuthSession {
  user: User;
  token: string;
  refreshToken: string;
  expiresAt: string;
  deviceId: string;
  isOffline: boolean;
}

export interface BiometricAuthConfig {
  enabled: boolean;
  touchId: boolean;
  faceId: boolean;
  fingerprint: boolean;
}

// Master Data Types
export interface Company extends BaseEntity {
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  isActive: boolean;
}

export interface Estate extends BaseEntity {
  companyId: string;
  name: string;
  code?: string;
  address?: string;
  luasTotal?: number;
  coordinates?: GeoCoordinates;
  isActive: boolean;
}

export interface Divisi extends BaseEntity {
  estateId: string;
  name: string;
  code?: string;
  luasHektar?: number;
  mandorId?: string;
  isActive: boolean;
}

export interface Blok extends BaseEntity {
  divisiId: string;
  name: string;
  code?: string;
  luasHektar?: number;
  tahunTanam?: number;
  jenisBibit?: string;
  produktivitasTarget?: number;
  coordinates?: GeoCoordinates;
  isActive: boolean;
}

export interface Karyawan extends BaseEntity {
  name: string;
  nik: string;
  email?: string;
  phone?: string;
  divisiId?: string;
  jabatan?: string;
  statusKerja: 'AKTIF' | 'CUTI' | 'NONAKTIF';
  tanggalMasuk?: string;
  alamat?: string;
  foto?: string;
  isActive: boolean;
}

// Geolocation Types
export interface GeoCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  heading?: number;
  speed?: number;
}

export interface GeoLocation {
  coordinates: GeoCoordinates;
  timestamp: string;
  address?: string;
}

// Notification Types
export type NotificationType = 'PANEN_APPROVAL_REQUEST' | 'PANEN_APPROVED' | 'PANEN_REJECTED' | 'GATE_CHECK_ALERT' | 'SYNC_COMPLETE' | 'SYNC_FAILED' | 'SYSTEM_ALERT';

export interface NotificationData {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, any>;
  userId: string;
  isRead: boolean;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  createdAt: string;
  expiresAt?: string;
}

export interface PushNotificationPayload {
  notification: {
    title: string;
    body: string;
    sound?: string;
    badge?: number;
  };
  data: Record<string, string>;
  to?: string;
  topic?: string;
}

// Sync Types
export type SyncStatus = 'IDLE' | 'SYNCING' | 'SUCCESS' | 'ERROR' | 'CONFLICT';

export interface SyncOperation {
  id: string;
  tableName: string;
  recordId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  payload: any;
  priority: number;
  retryCount: number;
  maxRetries: number;
  lastError?: string;
  scheduledAt?: string;
  createdAt: string;
  processedAt?: string;
}

export interface SyncConflict {
  id: string;
  tableName: string;
  recordId: string;
  localData: any;
  serverData: any;
  conflictType: 'UPDATE_CONFLICT' | 'DELETE_CONFLICT' | 'CREATE_CONFLICT';
  resolutionStrategy?: 'SERVER_WINS' | 'CLIENT_WINS' | 'MERGE' | 'MANUAL';
  resolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface SyncStats {
  totalOperations: number;
  completedOperations: number;
  failedOperations: number;
  pendingOperations: number;
  conflictsCount: number;
  lastSyncAt?: string;
  estimatedTimeRemaining?: number;
}

// Network Types
export interface NetworkStatus {
  isConnected: boolean;
  type: 'wifi' | 'cellular' | 'none' | 'unknown';
  isWifiEnabled: boolean;
  isCellularEnabled: boolean;
  details?: {
    isConnectionExpensive: boolean;
    ssid?: string;
    strength?: number;
    frequency?: number;
  };
}

// Storage Types
export interface StorageConfig {
  encryptionEnabled: boolean;
  compressionEnabled: boolean;
  maxDatabaseSize: number;
  autoVacuum: boolean;
  backupEnabled: boolean;
}

export interface StorageStats {
  totalSize: number;
  usedSize: number;
  freeSize: number;
  tableStats: Record<string, { rowCount: number; sizeBytes: number }>;
}

// API Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    hasNext?: boolean;
  };
}

export interface ApiError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
  requestId?: string;
}

// Form Types
export interface FormFieldError {
  field: string;
  message: string;
  code?: string;
}

export interface FormValidation {
  isValid: boolean;
  errors: FormFieldError[];
}

// Navigation Types
export type StackParamList = {
  // Auth Stack
  Login: undefined;
  BiometricAuth: { email: string };
  
  // Mandor Stack
  MandorHome: undefined;
  PanenInput: { blokId?: string };
  PanenEdit: { panenId: string };
  PanenHistory: undefined;
  
  // Asisten Stack
  AsistenHome: undefined;
  ApprovalList: undefined;
  ApprovalDetail: { approvalId: string };
  PanenReview: { panenId: string };
  
  // Satpam Stack
  SatpamHome: undefined;
  GateCheckInput: undefined;
  GateCheckEdit: { gateCheckId: string };
  GateCheckHistory: undefined;
  QRScanner: { mode: 'truck' | 'do' };
  
  // Manager Stack
  ManagerHome: undefined;
  Dashboard: undefined;
  Reports: undefined;
  Analytics: undefined;
  
  // Common Stack
  Profile: undefined;
  Settings: undefined;
  Help: undefined;
  About: undefined;
};

// Screen Props Types
export interface ScreenProps<T extends keyof StackParamList> {
  navigation: any; // Navigation prop from React Navigation
  route: { params: StackParamList[T] };
}

// Component Props Types
export interface LoadingScreenProps {
  message?: string;
  progress?: number;
  error?: string;
  onRetry?: () => void;
}

export interface OfflineBannerProps {
  visible?: boolean;
  message?: string;
}

export interface SyncStatusIndicatorProps {
  status: SyncStatus;
  progress?: number;
  onPress?: () => void;
}

// QR Scanner Types
export interface QRCodeData {
  data: string;
  type: string;
  bounds?: {
    origin: { x: number; y: number };
    size: { width: number; height: number };
  };
}

export interface QRScannerConfig {
  cameraType: 'front' | 'back';
  flashMode: 'auto' | 'on' | 'off';
  showMarker: boolean;
  markerStyle?: any;
  topContent?: React.ReactNode;
  bottomContent?: React.ReactNode;
}

// Camera Types
export interface CameraPhoto {
  uri: string;
  width: number;
  height: number;
  base64?: string;
  exif?: any;
}

export interface CameraConfig {
  quality: number; // 0-1
  base64: boolean;
  orientation: 'auto' | 'portrait' | 'landscape';
  allowsEditing: boolean;
  aspect: [number, number];
}

// Device Types
export interface DeviceInfo {
  id: string;
  name: string;
  model: string;
  osVersion: string;
  appVersion: string;
  installationId: string;
  firstInstalledAt: string;
  lastActiveAt: string;
  totalUsageHours: number;
}

// Settings Types
export interface AppSettings {
  syncInterval: number;
  offlineModeEnabled: boolean;
  autoBackupEnabled: boolean;
  biometricAuthEnabled: boolean;
  notificationSoundEnabled: boolean;
  dataCompressionEnabled: boolean;
  theme: 'light' | 'dark' | 'auto';
  language: 'id' | 'en';
}

// Error Types
export interface AppError extends Error {
  code: string;
  details?: any;
  timestamp: string;
  userId?: string;
  deviceId?: string;
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public field: string,
    public code?: string
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NetworkError extends Error {
  constructor(
    message: string,
    public status?: number,
    public response?: any
  ) {
    super(message);
    this.name = 'NetworkError';
  }
}

export class SyncError extends Error {
  constructor(
    message: string,
    public operation: string,
    public recordId?: string
  ) {
    super(message);
    this.name = 'SyncError';
  }
}

export class AuthenticationError extends Error {
  constructor(
    message: string,
    public code: 'INVALID_CREDENTIALS' | 'EXPIRED_TOKEN' | 'BIOMETRIC_FAILED' | 'OFFLINE_AUTH_FAILED'
  ) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

// Utility Types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequireAtLeastOne<T, Keys extends keyof T = keyof T> = Pick<T, Exclude<keyof T, Keys>> & {
  [K in Keys]-?: Required<Pick<T, K>> & Partial<Pick<T, Exclude<Keys, K>>>;
}[Keys];

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type EntityWithoutId<T extends BaseEntity> = Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'version'>;

// Event Types
export type DomainEvent = {
  type: string;
  payload: any;
  timestamp: string;
  userId: string;
  deviceId: string;
  metadata?: Record<string, any>;
};

export type EventHandler<T = any> = (event: DomainEvent & { payload: T }) => void | Promise<void>;

// Hook Types
export interface UseAsyncState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  execute: (...args: any[]) => Promise<T>;
  reset: () => void;
}

export interface UsePaginatedState<T> {
  data: T[];
  loading: boolean;
  error: Error | null;
  hasMore: boolean;
  page: number;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
}