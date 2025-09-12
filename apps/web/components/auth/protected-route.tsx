'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { PermissionManager } from '@/lib/auth/permissions';
import { UserRole } from '@/types/auth';
import { Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermissions?: string[];
  allowedRoles?: UserRole[];
  fallbackPath?: string;
  loadingComponent?: React.ComponentType;
  unauthorizedComponent?: React.ComponentType<{
    onRetry: () => void;
    message?: string;
  }>;
}

function DefaultLoadingComponent() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin mx-auto text-green-600 mb-4" />
        <p className="text-gray-600">Memuat...</p>
      </div>
    </div>
  );
}

function DefaultUnauthorizedComponent({ 
  onRetry, 
  message = 'Anda tidak memiliki akses untuk melihat halaman ini.' 
}: {
  onRetry: () => void;
  message?: string;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-red-100 rounded-full">
              <AlertTriangle className="h-8 w-8 text-red-600" />
            </div>
          </div>
          <CardTitle className="text-xl font-bold text-gray-900">
            Akses Ditolak
          </CardTitle>
          <CardDescription className="text-gray-600">
            {message}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={onRetry}
            className="w-full bg-green-600 hover:bg-green-700"
          >
            Kembali ke Dashboard
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function ProtectedRoute({
  children,
  requiredPermissions = [],
  allowedRoles = [],
  fallbackPath,
  loadingComponent: LoadingComponent = DefaultLoadingComponent,
  unauthorizedComponent: UnauthorizedComponent = DefaultUnauthorizedComponent,
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = React.useState(false);

  // All hooks must be called in the same order every time
  React.useEffect(() => {
    setMounted(true);
  }, []);

  // CRITICAL FIX: Enhanced authentication check with proper session restoration timing
  React.useEffect(() => {
    console.log('ProtectedRoute: checking authentication state', { mounted, isLoading, isAuthenticated, userRole: user?.role });
    
    if (mounted && !isLoading && !isAuthenticated) {
      console.log('ProtectedRoute: Session validation complete - no valid session found');
      // CRITICAL FIX: Increased timeout to allow for proper backend session validation
      const redirectTimer = setTimeout(() => {
        console.log('ProtectedRoute: Executing redirect to login after session restoration timeout');
        router.push('/login');
      }, 2000); // Increased to 2 seconds to allow for backend JWT/session validation
      
      return () => clearTimeout(redirectTimer);
    }
  }, [mounted, isLoading, isAuthenticated, router, user?.role]);

  const handleRetry = React.useCallback(() => {
    if (user) {
      const redirectPath = PermissionManager.getRoleBasedRedirectPath(user);
      router.push(redirectPath);
    } else {
      router.push('/login');
    }
  }, [user, router]);

  const hasAccess = React.useMemo(() => {
    // CRITICAL FIX: Properly handle loading states without granting premature access
    if (isLoading) {
      if (process.env.NODE_ENV === 'development') {
        console.log('[ProtectedRoute] Still loading, deferring access decision');
      }
      return null; // Return null to indicate undetermined state
    }
    
    if (!user) {
      if (process.env.NODE_ENV === 'development') {
        console.log('[ProtectedRoute] No user found, access denied');
      }
      return false;
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('[ProtectedRoute] Checking access for user:', {
        userRole: user.role,
        userEmail: user.email,
        allowedRoles,
        requiredPermissions,
        userPermissions: user.permissions
      });
    }

    // Check role-based access with normalized comparison
    if (allowedRoles.length > 0) {
      const normalizedUserRole = user.role?.toString().trim().toLowerCase();
      const normalizedAllowedRoles = allowedRoles.map(role => role.toString().trim().toLowerCase());
      
      if (!normalizedAllowedRoles.includes(normalizedUserRole)) {
        if (process.env.NODE_ENV === 'development') {
          console.warn('[ProtectedRoute] Access denied - Role mismatch:', {
            userRole: user.role,
            normalizedUserRole,
            allowedRoles,
            normalizedAllowedRoles
          });
        }
        return false;
      }
      
      // Special handling for super_admin role - check exact match
      if (normalizedUserRole === 'super_admin') {
        if (process.env.NODE_ENV === 'development') {
          console.log('✅ [ProtectedRoute] Super admin access granted');
        }
        return true;
      }
    }

    // Check permission-based access
    if (requiredPermissions.length > 0 && !PermissionManager.hasAnyPermission(user, requiredPermissions)) {
      if (process.env.NODE_ENV === 'development') {
        console.warn('[ProtectedRoute] Access denied - Permission mismatch:', {
          userRole: user.role,
          requiredPermissions,
          userPermissions: user.permissions,
          hasPermissions: PermissionManager.hasAnyPermission(user, requiredPermissions)
        });
      }
      return false;
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('✅ [ProtectedRoute] User has access', { 
        userRole: user.role, 
        allowedRoles, 
        requiredPermissions,
        accessGranted: true 
      });
    }
    return true;
  }, [user, allowedRoles, requiredPermissions, isLoading]);

  // Auto-redirect if user doesn't have access to this route
  React.useEffect(() => {
    if (mounted && user && !isLoading && hasAccess === false) {
      console.log('ProtectedRoute: auto-redirecting user to their role-based dashboard:', user.role);
      const redirectPath = PermissionManager.getRoleBasedRedirectPath(user);
      router.push(redirectPath);
    }
  }, [mounted, user, isLoading, hasAccess, router]);

  // Don't render anything on server-side
  if (!mounted) {
    return <LoadingComponent />;
  }

  // Show loading while checking authentication or determining access
  if (isLoading || hasAccess === null) {
    return <LoadingComponent />;
  }

  // Show loading if redirecting
  if (!isAuthenticated) {
    return <LoadingComponent />;
  }

  // Show unauthorized component if user doesn't have access
  if (hasAccess === false) {
    const message = allowedRoles.length > 0 
      ? `Halaman ini hanya dapat diakses oleh: ${allowedRoles.join(', ')}`
      : requiredPermissions.length > 0
      ? `Anda tidak memiliki izin yang diperlukan untuk mengakses halaman ini.`
      : 'Anda tidak memiliki akses untuk melihat halaman ini.';

    return <UnauthorizedComponent onRetry={handleRetry} message={message} />;
  }

  // Render children if user has access (hasAccess === true)
  return <>{children}</>;
}

// Higher-order component version
export function withProtectedRoute<P extends object>(
  Component: React.ComponentType<P>,
  options: Omit<ProtectedRouteProps, 'children'>
) {
  return function ProtectedComponent(props: P) {
    return (
      <ProtectedRoute {...options}>
        <Component {...props} />
      </ProtectedRoute>
    );
  };
}

// Optimized hook for checking permissions in components
export function usePermissions() {
  const { user } = useAuth();

  // Memoize permission functions to prevent unnecessary re-renders
  const hasPermission = React.useCallback(
    (permission: string, companyId?: string) => PermissionManager.hasPermission(user, permission, companyId),
    [user]
  );

  const hasAnyPermission = React.useCallback(
    (permissions: string[], companyId?: string) => PermissionManager.hasAnyPermission(user, permissions, companyId),
    [user]
  );

  const hasAllPermissions = React.useCallback(
    (permissions: string[], companyId?: string) => PermissionManager.hasAllPermissions(user, permissions, companyId),
    [user]
  );

  const canAccessRoute = React.useCallback(
    (route: string) => PermissionManager.canAccessRoute(user, route),
    [user]
  );

  const canPerformAction = React.useCallback(
    (action: string, resource?: any) => PermissionManager.canPerformAction(user, action, resource),
    [user]
  );

  // Memoize expensive computations
  const availableActions = React.useMemo(
    () => PermissionManager.getAvailableActions(user),
    [user]
  );

  const roleInfo = React.useMemo(
    () => user ? PermissionManager.getRoleDisplayInfo(user.role) : null,
    [user?.role]
  );

  return React.useMemo(() => ({
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    canAccessRoute,
    canPerformAction,
    availableActions,
    roleInfo,
    user,
  }), [
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    canAccessRoute,
    canPerformAction,
    availableActions,
    roleInfo,
    user
  ]);
}