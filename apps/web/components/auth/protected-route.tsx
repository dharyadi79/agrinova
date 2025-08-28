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

  // Redirect to login if not authenticated using useEffect to avoid setState during render
  React.useEffect(() => {
    if (mounted && !isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [mounted, isLoading, isAuthenticated, router]);

  const handleRetry = React.useCallback(() => {
    if (user) {
      const redirectPath = PermissionManager.getRoleBasedRedirectPath(user);
      router.push(redirectPath);
    } else {
      router.push('/login');
    }
  }, [user, router]);

  const hasAccess = React.useMemo(() => {
    if (!user) return false;

    // Check role-based access with normalized comparison
    if (allowedRoles.length > 0) {
      const normalizedUserRole = user.role?.toString().trim().toLowerCase();
      const normalizedAllowedRoles = allowedRoles.map(role => role.toString().trim().toLowerCase());
      
      if (!normalizedAllowedRoles.includes(normalizedUserRole)) {
        console.warn('Access denied - Role mismatch:', {
          userRole: user.role,
          normalizedUserRole,
          allowedRoles,
          normalizedAllowedRoles
        });
        return false;
      }
    }

    // Check permission-based access
    if (requiredPermissions.length > 0 && !PermissionManager.hasAnyPermission(user, requiredPermissions)) {
      return false;
    }

    return true;
  }, [user, allowedRoles, requiredPermissions]);

  // Don't render anything on server-side
  if (!mounted) {
    return <LoadingComponent />;
  }

  // Show loading while checking authentication
  if (isLoading) {
    return <LoadingComponent />;
  }

  // Show loading if redirecting
  if (!isAuthenticated) {
    return <LoadingComponent />;
  }

  // Show unauthorized component if user doesn't have access
  if (!hasAccess) {
    const message = allowedRoles.length > 0 
      ? `Halaman ini hanya dapat diakses oleh: ${allowedRoles.join(', ')}`
      : requiredPermissions.length > 0
      ? `Anda tidak memiliki izin yang diperlukan untuk mengakses halaman ini.`
      : 'Anda tidak memiliki akses untuk melihat halaman ini.';

    return <UnauthorizedComponent onRetry={handleRetry} message={message} />;
  }

  // Render children if user has access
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

// Hook for checking permissions in components
export function usePermissions() {
  const { user } = useAuth();

  return {
    hasPermission: (permission: string) => PermissionManager.hasPermission(user, permission),
    hasAnyPermission: (permissions: string[]) => PermissionManager.hasAnyPermission(user, permissions),
    hasAllPermissions: (permissions: string[]) => PermissionManager.hasAllPermissions(user, permissions),
    canAccessRoute: (route: string) => PermissionManager.canAccessRoute(user, route),
    canPerformAction: (action: string, resource?: any) => PermissionManager.canPerformAction(user, action, resource),
    getAvailableActions: () => PermissionManager.getAvailableActions(user),
    user,
  };
}