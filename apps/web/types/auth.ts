export type UserRole = 'super_admin' | 'company_admin' | 'mandor' | 'asisten' | 'satpam' | 'manager' | 'area_manager';

export interface LoginFormData {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface User {
  id: string;
  email: string;
  username?: string;
  password?: string;
  name: string;
  role: UserRole;
  avatar?: string;
  company?: string;
  companyId?: string;
  estate?: string;
  divisi?: string;
  permissions: string[];
  createdAt: Date;
  lastLogin?: Date;
  employeeId?: string;
  phoneNumber?: string;
  position?: string;
  status?: 'active' | 'inactive' | 'suspended';
  notes?: string;
  // Company admin specific fields
  companyAdminFor?: string[]; // Company IDs user is admin for
  isCurrentCompanyAdmin?: boolean; // Is admin for current company context
  
  // Multi-assignment fields for Manager and Asisten roles
  assignedEstates?: string[]; // Estate IDs for Manager role multi-assignment
  assignedEstateNames?: string[]; // Estate names for display
  assignedDivisions?: string[]; // Division IDs for Asisten role multi-assignment  
  assignedDivisionNames?: string[]; // Division names for display
  
  // Multi-assignment fields for Area Manager role
  assignedCompanies?: string[]; // Company IDs for Area Manager role multi-assignment
  assignedCompanyNames?: string[]; // Company names for display
  
  // Hierarchical Reporting - Manager reports to Area Manager
  reportingToAreaManagerId?: string; // Area Manager ID that this Manager reports to
  reportingToAreaManagerName?: string; // Area Manager name for display
  directReportManagerIds?: string[]; // Manager IDs that report to this Area Manager
  directReportManagerNames?: string[]; // Manager names for display
  
  // Legacy support - these fields maintain backward compatibility
  // estate/divisi remain for single-assignment roles and display purposes
}

export interface UserProfile {
  id: string;
  userId: string;
  displayName?: string;
  phoneNumber?: string;
  position?: string;
  employeeId?: string;
  department?: string;
  supervisor?: string;
  preferences: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserPreferences {
  language: 'id' | 'en';
  theme: 'light' | 'dark' | 'auto';
  notifications: {
    email: boolean;
    push: boolean;
    sms: boolean;
  };
  dashboard: {
    defaultView: string;
    autoRefresh: boolean;
    refreshInterval: number;
  };
}

export interface AuthSession {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data?: AuthSession;
  errors?: Record<string, string[]>;
}

export interface LoginAttempt {
  email: string;
  success: boolean;
  timestamp: Date;
  ipAddress: string;
  userAgent: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  loading: boolean;
  error: string | null;
  lastLoginAttempt: LoginAttempt | null;
}

export interface QRCodeData {
  type: 'login';
  sessionId: string;
  expiresAt: number;
  redirect?: string;
}

// Company model for multi-tenant system
export interface Company {
  id: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
}

// Company Admin assignment
export interface CompanyAdmin {
  id: string;
  userId: string;
  companyId: string;
  canManageEstate: boolean;
  canManageDivisi: boolean;
  canManageBlocks: boolean;
  canManageUsers: boolean;
  canManageEmployees: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
  user?: User;
  company?: Company;
}

// Area Manager Company Assignment (for multi-company access)
export interface AreaManagerCompanyAssignment {
  id: string;
  userId: string;
  companyId: string;
  canViewReports: boolean;
  canManageUsers: boolean;
  canAccessSystemLogs: boolean;
  canExportData: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  updatedBy?: string;
  user?: User;
  company?: Company;
  createdByUser?: User;
  updatedByUser?: User;
}

// Estate model for company structure
export interface Estate {
  id: string;
  companyId: string;
  code: string;
  name: string;
  description?: string;
  location?: string;
  area?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  company?: Company;
}

// Divisi model for estate structure
export interface Divisi {
  id: string;
  estateId: string;
  code: string;
  name: string;
  description?: string;
  area?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  estate?: Estate;
}

// Block model for divisi structure
export interface Block {
  id: string;
  divisiId: string;
  code: string;
  name: string;
  description?: string;
  area?: number;
  plantingYear?: number;
  palmCount?: number;
  varietyType?: string;
  isActive: boolean;
  latitude?: number;
  longitude?: number;
  elevation?: number;
  createdAt: Date;
  updatedAt: Date;
  divisi?: Divisi;
}

// Role configurations with Indonesian labels
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  'super_admin': 'Super Admin',
  'company_admin': 'Company Admin',
  'mandor': 'Mandor',
  'asisten': 'Asisten',
  'satpam': 'Satpam',
  'manager': 'Manager',
  'area_manager': 'Area Manager',
};

export const USER_ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  'super_admin': 'Kelola seluruh sistem lintas perusahaan & assign company admin',
  'company_admin': 'Kelola master data perusahaan (estate, divisi, blok, karyawan, user)',
  'mandor': 'Input data panen & kelola karyawan lapangan',
  'asisten': 'Approve data panen & monitoring operasional',
  'satpam': 'Gate check & pencatatan keluar masuk kendaraan',
  'manager': 'Monitoring & laporan estate/divisi',
  'area_manager': 'Monitoring lintas unit & pelaporan regional',
};

// Role-specific dashboard paths
export const DEFAULT_DASHBOARD_PATHS: Record<UserRole, string> = {
  'super_admin': '/dashboard/super-admin',
  'company_admin': '/dashboard/company-admin',
  'mandor': '/dashboard/mandor',
  'asisten': '/dashboard/asisten',
  'satpam': '/dashboard/satpam',
  'manager': '/dashboard/manager',
  'area_manager': '/dashboard/area-manager',
};

// Permission definitions
export const PERMISSIONS = {
  // Super Admin permissions
  SUPER_ADMIN_ALL: 'super_admin:all',
  COMPANY_CREATE: 'company:create',
  COMPANY_READ: 'company:read',
  COMPANY_UPDATE: 'company:update',
  COMPANY_DELETE: 'company:delete',
  COMPANY_ADMIN_ASSIGN: 'company_admin:assign',
  COMPANY_ADMIN_REVOKE: 'company_admin:revoke',
  
  // Company Admin permissions (scoped to company)
  COMPANY_ADMIN_ALL: 'company_admin:all',
  ESTATE_CREATE: 'estate:create',
  ESTATE_READ: 'estate:read',
  ESTATE_UPDATE: 'estate:update',
  ESTATE_DELETE: 'estate:delete',
  DIVISI_CREATE: 'divisi:create',
  DIVISI_READ: 'divisi:read',
  DIVISI_UPDATE: 'divisi:update',
  DIVISI_DELETE: 'divisi:delete',
  BLOCK_CREATE: 'block:create',
  BLOCK_READ: 'block:read',
  BLOCK_UPDATE: 'block:update',
  BLOCK_DELETE: 'block:delete',
  EMPLOYEE_CREATE: 'employee:create',
  EMPLOYEE_READ: 'employee:read',
  EMPLOYEE_UPDATE: 'employee:update',
  EMPLOYEE_DELETE: 'employee:delete',
  
  // Hierarchical User Management
  USER_READ: 'user:read',
  USER_MANAGE: 'user:manage',
  USER_CREATE: 'user:create',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',
  USER_ASSIGN_ROLE: 'user:assign_role',
  USER_ASSIGN_SCOPE: 'user:assign_scope',
  
  // Scoped permissions
  USER_MANAGE_COMPANY: 'user:manage_company',
  USER_MANAGE_ESTATE: 'user:manage_estate',
  USER_MANAGE_DIVISION: 'user:manage_division',
  
  // Role-specific management
  MANAGE_COMPANY_ADMIN: 'manage:company_admin',
  MANAGE_AREA_MANAGER: 'manage:area_manager',
  ASSIGN_AREA_MANAGER_COMPANIES: 'assign:area_manager_companies', // Super-admin exclusive
  VIEW_AREA_MANAGER_ASSIGNMENTS: 'view:area_manager_assignments', // Super-admin exclusive
  MANAGE_MANAGER: 'manage:manager',
  MANAGE_ASISTEN: 'manage:asisten',
  MANAGE_MANDOR: 'manage:mandor',
  MANAGE_SATPAM: 'manage:satpam',
  
  // Harvest permissions
  HARVEST_CREATE: 'harvest:create',
  HARVEST_READ: 'harvest:read',
  HARVEST_UPDATE: 'harvest:update',
  HARVEST_DELETE: 'harvest:delete',
  
  // Approval permissions
  APPROVAL_VIEW: 'approval:view',
  APPROVAL_APPROVE: 'approval:approve',
  APPROVAL_REJECT: 'approval:reject',
  
  // Gate check permissions
  GATE_CHECK_CREATE: 'gate_check:create',
  GATE_CHECK_READ: 'gate_check:read',
  GATE_CHECK_UPDATE: 'gate_check:update',
  
  // Reporting
  REPORT_VIEW: 'reports:read',
  REPORT_EXPORT: 'report:export',
  
  // System admin
  SYSTEM_CONFIG: 'system:config',
  SYSTEM_LOGS: 'system:logs',
} as const;

// Role-based permissions mapping
export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  'super_admin': [
    PERMISSIONS.SUPER_ADMIN_ALL,
    PERMISSIONS.COMPANY_CREATE,
    PERMISSIONS.COMPANY_READ,
    PERMISSIONS.COMPANY_UPDATE,
    PERMISSIONS.COMPANY_DELETE,
    PERMISSIONS.COMPANY_ADMIN_ASSIGN,
    PERMISSIONS.COMPANY_ADMIN_REVOKE,
    PERMISSIONS.USER_READ,
    PERMISSIONS.USER_MANAGE,
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.USER_DELETE,
    PERMISSIONS.USER_ASSIGN_ROLE,
    PERMISSIONS.USER_ASSIGN_SCOPE,
    PERMISSIONS.USER_MANAGE_COMPANY,
    PERMISSIONS.MANAGE_COMPANY_ADMIN,
    PERMISSIONS.MANAGE_AREA_MANAGER,
    PERMISSIONS.ASSIGN_AREA_MANAGER_COMPANIES,
    PERMISSIONS.VIEW_AREA_MANAGER_ASSIGNMENTS,
    PERMISSIONS.MANAGE_MANAGER,
    PERMISSIONS.MANAGE_ASISTEN,
    PERMISSIONS.MANAGE_MANDOR,
    PERMISSIONS.MANAGE_SATPAM,
    PERMISSIONS.REPORT_VIEW,
    PERMISSIONS.REPORT_EXPORT,
    PERMISSIONS.SYSTEM_CONFIG,
    PERMISSIONS.SYSTEM_LOGS,
  ],
  'company_admin': [
    PERMISSIONS.COMPANY_ADMIN_ALL,
    PERMISSIONS.ESTATE_CREATE,
    PERMISSIONS.ESTATE_READ,
    PERMISSIONS.ESTATE_UPDATE,
    PERMISSIONS.ESTATE_DELETE,
    PERMISSIONS.DIVISI_CREATE,
    PERMISSIONS.DIVISI_READ,
    PERMISSIONS.DIVISI_UPDATE,
    PERMISSIONS.DIVISI_DELETE,
    PERMISSIONS.BLOCK_CREATE,
    PERMISSIONS.BLOCK_READ,
    PERMISSIONS.BLOCK_UPDATE,
    PERMISSIONS.BLOCK_DELETE,
    PERMISSIONS.EMPLOYEE_CREATE,
    PERMISSIONS.EMPLOYEE_READ,
    PERMISSIONS.EMPLOYEE_UPDATE,
    PERMISSIONS.EMPLOYEE_DELETE,
    PERMISSIONS.USER_READ,
    PERMISSIONS.USER_MANAGE,
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.USER_DELETE,
    PERMISSIONS.USER_ASSIGN_ROLE,
    PERMISSIONS.USER_ASSIGN_SCOPE,
    PERMISSIONS.USER_MANAGE_COMPANY,
    PERMISSIONS.USER_MANAGE_ESTATE,
    PERMISSIONS.USER_MANAGE_DIVISION,
    PERMISSIONS.MANAGE_AREA_MANAGER,
    PERMISSIONS.MANAGE_MANAGER,
    PERMISSIONS.MANAGE_ASISTEN,
    PERMISSIONS.MANAGE_MANDOR,
    PERMISSIONS.MANAGE_SATPAM,
    PERMISSIONS.HARVEST_READ,
    PERMISSIONS.APPROVAL_VIEW,
    PERMISSIONS.GATE_CHECK_READ,
    PERMISSIONS.REPORT_VIEW,
    PERMISSIONS.REPORT_EXPORT,
  ],
  'area_manager': [
    PERMISSIONS.HARVEST_READ,
    PERMISSIONS.APPROVAL_VIEW,
    PERMISSIONS.GATE_CHECK_READ,
    PERMISSIONS.REPORT_VIEW,
    PERMISSIONS.REPORT_EXPORT,
    PERMISSIONS.USER_READ,
    PERMISSIONS.USER_MANAGE,
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.USER_DELETE,
    PERMISSIONS.USER_MANAGE_ESTATE,
    PERMISSIONS.USER_MANAGE_DIVISION,
    PERMISSIONS.MANAGE_MANAGER,
    PERMISSIONS.MANAGE_ASISTEN,
    PERMISSIONS.MANAGE_MANDOR,
    PERMISSIONS.MANAGE_SATPAM,
    PERMISSIONS.SYSTEM_LOGS,
  ],
  manager: [
    PERMISSIONS.HARVEST_READ,
    PERMISSIONS.APPROVAL_VIEW,
    PERMISSIONS.GATE_CHECK_READ,
    PERMISSIONS.REPORT_VIEW,
    PERMISSIONS.REPORT_EXPORT,
    PERMISSIONS.USER_READ,
    PERMISSIONS.USER_MANAGE,
    PERMISSIONS.USER_CREATE,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.USER_DELETE,
    PERMISSIONS.USER_MANAGE_ESTATE,
    PERMISSIONS.USER_MANAGE_DIVISION,
    PERMISSIONS.MANAGE_ASISTEN,
    PERMISSIONS.MANAGE_MANDOR,
    PERMISSIONS.MANAGE_SATPAM,
  ],
  asisten: [
    PERMISSIONS.HARVEST_READ,
    PERMISSIONS.APPROVAL_VIEW,
    PERMISSIONS.APPROVAL_APPROVE,
    PERMISSIONS.APPROVAL_REJECT,
    PERMISSIONS.GATE_CHECK_READ,
    PERMISSIONS.REPORT_VIEW,
    PERMISSIONS.USER_READ,
  ],
  mandor: [
    PERMISSIONS.HARVEST_CREATE,
    PERMISSIONS.HARVEST_READ,
    PERMISSIONS.HARVEST_UPDATE,
    PERMISSIONS.USER_READ,
  ],
  satpam: [
    PERMISSIONS.GATE_CHECK_CREATE,
    PERMISSIONS.GATE_CHECK_READ,
    PERMISSIONS.GATE_CHECK_UPDATE,
    PERMISSIONS.HARVEST_READ,
  ],
};

// Navigation menu items for each role
export const ROLE_NAVIGATION: Record<UserRole, Array<{
  label: string;
  path: string;
  icon: string;
  permissions?: string[];
}>> = {
  'super_admin': [
    { label: 'Dashboard Sistem', path: '/dashboard/super-admin', icon: 'BarChart3' },
    { label: 'Kelola Perusahaan', path: '/dashboard/super-admin/companies', icon: 'Building' },
    { label: 'Company Admin', path: '/dashboard/super-admin/company-admins', icon: 'UserCheck' },
    { label: 'Monitoring Global', path: '/dashboard/super-admin/monitoring', icon: 'Globe' },
    { label: 'System Logs', path: '/dashboard/super-admin/system-logs', icon: 'Terminal' },
  ],
  'company_admin': [
    { label: 'Dashboard Perusahaan', path: '/dashboard/company-admin', icon: 'BarChart3' },
    { label: 'Kelola Estate', path: '/dashboard/company-admin/estates', icon: 'MapPin' },
    { label: 'Kelola Divisi', path: '/dashboard/company-admin/divisions', icon: 'Grid3x3' },
    { label: 'Kelola Blok', path: '/dashboard/company-admin/blocks', icon: 'Square' },
    { label: 'Kelola Karyawan', path: '/dashboard/company-admin/employees', icon: 'Users' },
    { label: 'Kelola User', path: '/dashboard/company-admin/users', icon: 'UserCog' },
    { label: 'Laporan Master Data', path: '/dashboard/company-admin/reports', icon: 'FileText' },
  ],
  mandor: [
    { label: 'Dashboard', path: '/dashboard/mandor', icon: 'BarChart3' },
    { label: 'Input Panen', path: '/dashboard/mandor/panen/multiple-entry', icon: 'Plus' },
    { label: 'Data Karyawan', path: '/dashboard/mandor/workers', icon: 'Users' },
    { label: 'Riwayat Panen', path: '/dashboard/mandor/history', icon: 'History' },
    { label: 'Notifikasi', path: '/dashboard/mandor/notifications', icon: 'Bell' },
  ],
  asisten: [
    { label: 'Dashboard', path: '/dashboard/asisten', icon: 'BarChart3' },
    { label: 'Persetujuan', path: '/dashboard/asisten/approval', icon: 'CheckCircle' },
    { label: 'Monitoring Panen', path: '/dashboard/asisten/monitoring', icon: 'Eye' },
    { label: 'Gate Check', path: '/dashboard/asisten/gate-check', icon: 'Truck' },
    { label: 'Laporan', path: '/dashboard/asisten/reports', icon: 'FileText' },
    { label: 'Notifikasi', path: '/dashboard/asisten/notifications', icon: 'Bell' },
  ],
  satpam: [
    { label: 'Dashboard', path: '/dashboard/satpam', icon: 'BarChart3' },
    { label: 'Gate Check', path: '/dashboard/satpam/gate-check', icon: 'Truck' },
    { label: 'Scan QR', path: '/dashboard/satpam/qr-scan', icon: 'QrCode' },
    { label: 'Log Kendaraan', path: '/dashboard/satpam/vehicle-logs', icon: 'List' },
    { label: 'Laporan Harian', path: '/dashboard/satpam/daily-report', icon: 'Calendar' },
  ],
  manager: [
    { label: 'Dashboard', path: '/dashboard/manager', icon: 'BarChart3' },
    { label: 'Overview Estate', path: '/dashboard/manager/overview', icon: 'TrendingUp' },
    { label: 'Laporan Panen', path: '/dashboard/manager/harvest-reports', icon: 'FileText' },
    { label: 'Analisis Kinerja', path: '/dashboard/manager/analytics', icon: 'PieChart' },
    { label: 'Kelola User', path: '/dashboard/manager/users', icon: 'Users' },
  ],
  'area_manager': [
    { label: 'Multi-Company Dashboard', path: '/dashboard/area-manager', icon: 'BarChart3' },
    { label: 'Company Comparison', path: '/dashboard/area-manager/comparison', icon: 'GitCompare' },
    { label: 'Executive Reports', path: '/dashboard/area-manager/executive-reports', icon: 'FileText' },
    { label: 'Cross-Company Analytics', path: '/dashboard/area-manager/regional-analytics', icon: 'PieChart' },
    { label: 'Manage Users', path: '/dashboard/area-manager/users', icon: 'Users' },
    { label: 'System Monitoring', path: '/dashboard/area-manager/system-logs', icon: 'Terminal' },
  ],
};