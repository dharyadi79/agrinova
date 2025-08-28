'use client';

import { User, UserRole, PERMISSIONS, ROLE_PERMISSIONS, Company } from '@/types/auth';

export class PermissionManager {
  static hasPermission(user: User | null, permission: string, companyId?: string): boolean {
    if (!user) return false;
    
    // Super Admin has all permissions across all companies
    if (user.role === 'super_admin') return true;
    
    // For company-scoped permissions, check if user has access to the company
    if (companyId && user.role === 'company_admin') {
      const hasCompanyAccess = user.companyAdminFor?.includes(companyId) || user.companyId === companyId;
      if (!hasCompanyAccess) return false;
    }
    
    // If user doesn't have permissions array, populate from role-based permissions
    const userPermissions = user.permissions && Array.isArray(user.permissions) && user.permissions.length > 0
      ? user.permissions
      : ROLE_PERMISSIONS[user.role] || [];
    
    if (userPermissions.length === 0) {
      console.warn('User has no permissions defined:', { user: user.email, role: user.role });
      return false;
    }
    
    return userPermissions.includes(permission);
  }

  static hasAnyPermission(user: User | null, permissions: string[], companyId?: string): boolean {
    if (!user) return false;
    return permissions.some(permission => this.hasPermission(user, permission, companyId));
  }

  static hasAllPermissions(user: User | null, permissions: string[], companyId?: string): boolean {
    if (!user) return false;
    return permissions.every(permission => this.hasPermission(user, permission, companyId));
  }

  static canAccessRoute(user: User | null, route: string): boolean {
    if (!user) return false;

    // Map routes to required permissions
    const routePermissions: Record<string, string[]> = {
      // Super Admin routes
      '/dashboard/super-admin': [PERMISSIONS.SUPER_ADMIN_ALL],
      '/dashboard/super-admin/companies': [PERMISSIONS.COMPANY_READ],
      '/dashboard/super-admin/company-admins': [PERMISSIONS.COMPANY_ADMIN_ASSIGN],
      '/dashboard/super-admin/monitoring': [PERMISSIONS.SUPER_ADMIN_ALL],
      '/dashboard/super-admin/system-logs': [PERMISSIONS.SYSTEM_LOGS],

      // Company Admin routes
      '/dashboard/company-admin': [PERMISSIONS.COMPANY_ADMIN_ALL],
      '/dashboard/company-admin/estates': [PERMISSIONS.ESTATE_READ],
      '/dashboard/company-admin/divisions': [PERMISSIONS.DIVISI_READ],
      '/dashboard/company-admin/blocks': [PERMISSIONS.BLOCK_READ],
      '/dashboard/company-admin/employees': [PERMISSIONS.EMPLOYEE_READ],
      '/dashboard/company-admin/users': [PERMISSIONS.USER_READ],
      '/dashboard/company-admin/reports': [PERMISSIONS.REPORT_VIEW],

      // Mandor routes
      '/dashboard/mandor': [PERMISSIONS.HARVEST_READ],
      '/dashboard/mandor/panen': [PERMISSIONS.HARVEST_CREATE, PERMISSIONS.HARVEST_READ],
      '/dashboard/mandor/workers': [PERMISSIONS.USER_READ],
      '/dashboard/mandor/history': [PERMISSIONS.HARVEST_READ],
      '/dashboard/mandor/notifications': [PERMISSIONS.HARVEST_READ],

      // Asisten routes
      '/dashboard/asisten': [PERMISSIONS.APPROVAL_VIEW],
      '/dashboard/asisten/approval': [PERMISSIONS.APPROVAL_VIEW, PERMISSIONS.APPROVAL_APPROVE],
      '/dashboard/asisten/monitoring': [PERMISSIONS.HARVEST_READ, PERMISSIONS.APPROVAL_VIEW],
      '/dashboard/asisten/gate-check': [PERMISSIONS.GATE_CHECK_READ],
      '/dashboard/asisten/reports': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/asisten/notifications': [PERMISSIONS.APPROVAL_VIEW],

      // Satpam routes
      '/dashboard/satpam': [PERMISSIONS.GATE_CHECK_READ],
      '/dashboard/satpam/gate-check': [PERMISSIONS.GATE_CHECK_CREATE, PERMISSIONS.GATE_CHECK_READ],
      '/dashboard/satpam/qr-scan': [PERMISSIONS.GATE_CHECK_CREATE],
      '/dashboard/satpam/vehicle-logs': [PERMISSIONS.GATE_CHECK_READ],
      '/dashboard/satpam/daily-report': [PERMISSIONS.GATE_CHECK_READ],

      // Manager routes
      '/dashboard/manager': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/manager/overview': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/manager/harvest-reports': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/manager/analytics': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/manager/users': [PERMISSIONS.USER_MANAGE],

      // Area Manager routes
      '/dashboard/area-manager': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/area-manager/multi-estate': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/area-manager/comparison': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/area-manager/executive-reports': [PERMISSIONS.REPORT_VIEW, PERMISSIONS.REPORT_EXPORT],
      '/dashboard/area-manager/regional-analytics': [PERMISSIONS.REPORT_VIEW],
      '/dashboard/area-manager/users': [PERMISSIONS.USER_MANAGE],
      '/dashboard/area-manager/estate-management': [PERMISSIONS.USER_MANAGE],
      '/dashboard/area-manager/system-logs': [PERMISSIONS.SYSTEM_LOGS],
    };

    const requiredPermissions = routePermissions[route];
    if (!requiredPermissions) return true; // Allow access to unprotected routes

    return this.hasAnyPermission(user, requiredPermissions);
  }

  static getRoleBasedRedirectPath(user: User | null): string {
    if (!user) return '/login';

    const roleBasedPaths: Record<UserRole, string> = {
      'super_admin': '/dashboard/super-admin',
      'company_admin': '/dashboard/company-admin',
      'mandor': '/dashboard/mandor',
      'asisten': '/dashboard/asisten',
      'satpam': '/dashboard/satpam',
      'manager': '/dashboard/manager',
      'area_manager': '/dashboard/area-manager',
    };

    return roleBasedPaths[user.role] || '/dashboard';
  }

  static filterMenuItemsByPermissions(
    user: User | null,
    menuItems: Array<{
      label: string;
      path: string;
      icon: string;
      permissions?: string[];
    }>
  ) {
    if (!user) return [];

    return menuItems.filter(item => {
      if (!item.permissions || item.permissions.length === 0) return true;
      return this.hasAnyPermission(user, item.permissions);
    });
  }

  static canPerformAction(user: User | null, action: string, resource?: any): boolean {
    if (!user) return false;

    // Define action-permission mappings
    const actionPermissions: Record<string, string> = {
      'create_harvest': PERMISSIONS.HARVEST_CREATE,
      'update_harvest': PERMISSIONS.HARVEST_UPDATE,
      'delete_harvest': PERMISSIONS.HARVEST_DELETE,
      'approve_harvest': PERMISSIONS.APPROVAL_APPROVE,
      'reject_harvest': PERMISSIONS.APPROVAL_REJECT,
      'create_gate_check': PERMISSIONS.GATE_CHECK_CREATE,
      'update_gate_check': PERMISSIONS.GATE_CHECK_UPDATE,
      'view_reports': PERMISSIONS.REPORT_VIEW,
      'export_reports': PERMISSIONS.REPORT_EXPORT,
      'manage_users': PERMISSIONS.USER_MANAGE,
      'view_system_logs': PERMISSIONS.SYSTEM_LOGS,
    };

    const requiredPermission = actionPermissions[action];
    if (!requiredPermission) return false;

    return this.hasPermission(user, requiredPermission);
  }

  static getRoleDisplayInfo(role: UserRole) {
    const roleInfo: Record<UserRole, {
      label: string;
      description: string;
      color: string;
      icon: string;
    }> = {
      'super_admin': {
        label: 'Super Admin',
        description: 'Kelola seluruh sistem lintas perusahaan & assign company admin',
        color: 'bg-red-100 text-red-800',
        icon: 'Shield',
      },
      'company_admin': {
        label: 'Company Admin',
        description: 'Kelola master data perusahaan (estate, divisi, blok, karyawan, user)',
        color: 'bg-indigo-100 text-indigo-800',
        icon: 'Building',
      },
      mandor: {
        label: 'Mandor',
        description: 'Input data panen & kelola karyawan lapangan',
        color: 'bg-blue-100 text-blue-800',
        icon: 'Users',
      },
      asisten: {
        label: 'Asisten',
        description: 'Approve data panen & monitoring operasional',
        color: 'bg-green-100 text-green-800',
        icon: 'CheckCircle',
      },
      satpam: {
        label: 'Satpam',
        description: 'Gate check & pencatatan keluar masuk kendaraan',
        color: 'bg-yellow-100 text-yellow-800',
        icon: 'Shield',
      },
      manager: {
        label: 'Manager',
        description: 'Monitoring & laporan estate/divisi',
        color: 'bg-purple-100 text-purple-800',
        icon: 'TrendingUp',
      },
      'area_manager': {
        label: 'Area Manager',
        description: 'Monitoring lintas unit & pelaporan regional',
        color: 'bg-orange-100 text-orange-800',
        icon: 'Building2',
      },
    };

    return roleInfo[role];
  }

  static getAvailableActions(user: User | null): string[] {
    if (!user) return [];

    const permissionActions: Record<string, string[]> = {
      [PERMISSIONS.HARVEST_CREATE]: ['create_harvest'],
      [PERMISSIONS.HARVEST_UPDATE]: ['update_harvest'],
      [PERMISSIONS.HARVEST_DELETE]: ['delete_harvest'],
      [PERMISSIONS.APPROVAL_APPROVE]: ['approve_harvest'],
      [PERMISSIONS.APPROVAL_REJECT]: ['reject_harvest'],
      [PERMISSIONS.GATE_CHECK_CREATE]: ['create_gate_check'],
      [PERMISSIONS.GATE_CHECK_UPDATE]: ['update_gate_check'],
      [PERMISSIONS.REPORT_VIEW]: ['view_reports'],
      [PERMISSIONS.REPORT_EXPORT]: ['export_reports'],
      [PERMISSIONS.USER_MANAGE]: ['manage_users'],
      [PERMISSIONS.SYSTEM_LOGS]: ['view_system_logs'],
    };

    const availableActions: string[] = [];
    
    // Use the same permission resolution logic as hasPermission
    const userPermissions = user.permissions && Array.isArray(user.permissions) && user.permissions.length > 0
      ? user.permissions
      : ROLE_PERMISSIONS[user.role] || [];
    
    userPermissions.forEach(permission => {
      const actions = permissionActions[permission];
      if (actions) {
        availableActions.push(...actions);
      }
    });

    return [...new Set(availableActions)]; // Remove duplicates
  }

  // Multi-tenant helper methods
  static isCompanyAdmin(user: User | null, companyId?: string): boolean {
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    if (user.role !== 'company_admin') return false;
    
    if (!companyId) return user.companyAdminFor && user.companyAdminFor.length > 0;
    return user.companyAdminFor?.includes(companyId) || user.companyId === companyId;
  }

  static isSuperAdmin(user: User | null): boolean {
    return user?.role === 'super_admin';
  }

  static canManageCompany(user: User | null, companyId?: string): boolean {
    if (!user) return false;
    return this.isSuperAdmin(user) || this.isCompanyAdmin(user, companyId);
  }

  static getAccessibleCompanies(user: User | null): string[] {
    if (!user) return [];
    if (this.isSuperAdmin(user)) return ['*']; // Access to all companies
    if (user.role === 'company_admin' && user.companyAdminFor) {
      return user.companyAdminFor;
    }
    if (user.companyId) return [user.companyId];
    return [];
  }

  static canAccessCompanyData(user: User | null, companyId: string): boolean {
    if (!user) return false;
    if (this.isSuperAdmin(user)) return true;
    
    const accessibleCompanies = this.getAccessibleCompanies(user);
    return accessibleCompanies.includes('*') || accessibleCompanies.includes(companyId);
  }

  static getCompanyScopedPermissions(user: User | null, companyId: string): string[] {
    if (!user) return [];
    if (!this.canAccessCompanyData(user, companyId)) return [];
    
    return user.permissions;
  }

  static hasCompanyScopedPermission(user: User | null, permission: string, companyId: string): boolean {
    if (!user) return false;
    if (!this.canAccessCompanyData(user, companyId)) return false;
    
    return this.hasPermission(user, permission, companyId);
  }
}