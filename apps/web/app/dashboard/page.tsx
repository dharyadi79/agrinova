'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { PermissionManager } from '@/lib/auth/permissions';
import { Loader2 } from 'lucide-react';

export default function DashboardPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  React.useEffect(() => {
    // Wait for authentication state to be fully loaded
    if (isLoading) return;
    
    if (!isAuthenticated) {
      console.log('Dashboard: User not authenticated, redirecting to login');
      router.push('/login');
      return;
    }

    if (user) {
      console.log('Dashboard: User authenticated, redirecting to role-based dashboard:', user.role);
      // Redirect to role-specific dashboard
      const roleBasedPath = PermissionManager.getRoleBasedRedirectPath(user);
      router.push(roleBasedPath);
    }
  }, [user, isAuthenticated, isLoading, router]);

  // Show loading while auth state is loading
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-green-600 mb-4" />
          <p className="text-gray-600">Memuat data authentication...</p>
        </div>
      </div>
    );
  }

  // Show loading while redirecting
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin mx-auto text-green-600 mb-4" />
        <p className="text-gray-600">Mengarahkan ke dashboard...</p>
      </div>
    </div>
  );
}