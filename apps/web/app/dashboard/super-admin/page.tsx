'use client';

import React from 'react';
import { PERMISSIONS } from '@/types/auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { SuperAdminDashboard } from '@/components/dashboard/super-admin-dashboard';

export default function SuperAdminDashboardPage() {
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