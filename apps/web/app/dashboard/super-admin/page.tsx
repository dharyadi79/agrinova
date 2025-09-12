'use client';

import React from 'react';
import { PERMISSIONS } from '@/types/auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { SuperAdminDashboard } from '@/components/dashboard/super-admin-dashboard';
import { usePerformanceTracking } from '@/lib/monitoring/performance-tracker';
import { useAuth } from '@/hooks/use-auth';

// Error Boundary Component for debugging
class SuperAdminErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: any }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('Super Admin Dashboard Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 py-8 px-4">
          <div className="max-w-2xl mx-auto">
            <div className="bg-red-50 border border-red-200 rounded-lg p-6">
              <h1 className="text-xl font-bold text-red-800 mb-4">
                Super Admin Dashboard Error
              </h1>
              <p className="text-red-700 mb-4">
                An error occurred while loading the super admin dashboard.
              </p>
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold">Error Details</summary>
                <pre className="mt-2 bg-red-100 p-3 rounded overflow-auto">
                  {this.state.error?.toString()}
                </pre>
              </details>
              <button
                onClick={() => window.location.reload()}
                className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function SuperAdminDashboardContent() {
  const { user } = useAuth();
  
  // Track performance for this route with optimized settings
  usePerformanceTracking('/dashboard/super-admin', 'super_admin');

  // Performance monitoring with reduced logging
  React.useEffect(() => {
    const startTime = performance.now();
    
    // Only log in development
    if (process.env.NODE_ENV === 'development') {
      console.log('SuperAdminDashboardContent mounted with user:', {
        userEmail: user?.email,
        userRole: user?.role,
        hasPermissions: !!user?.permissions
      });
    }
    
    return () => {
      const mountTime = performance.now() - startTime;
      if (mountTime > 100 && process.env.NODE_ENV === 'development') {
        console.warn(`⚠️ Super Admin Page: Slow mount detected (${mountTime.toFixed(0)}ms)`);
      }
    };
  }, [user]);

  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.SUPER_ADMIN_ALL]}
    >
      <SuperAdminLayout
        title="Dashboard"
        description="Complete control and visibility over the entire Agrinova system"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'Dashboard' }
        ]}
      >
        <SuperAdminDashboard />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}

export default function SuperAdminDashboardPage() {
  return (
    <SuperAdminErrorBoundary>
      <SuperAdminDashboardContent />
    </SuperAdminErrorBoundary>
  );
}