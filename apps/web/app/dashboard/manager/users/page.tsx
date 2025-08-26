'use client';

import * as React from 'react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { ManagerUserManagement } from '@/components/dashboard/manager-user-management';
import { PERMISSIONS } from '@/types/auth';

export default function ManagerUsersPage() {
  return (
    <ProtectedRoute
      allowedRoles={['manager']}
      requiredPermissions={[PERMISSIONS.USER_MANAGE]}
    >
      <DashboardLayout
        title="Kelola Pengguna Estate"
        description="Manajemen pengguna dalam estate yang Anda kelola"
        breadcrumbItems={[
          { label: 'Manager', href: '/dashboard/manager' },
          { label: 'Kelola Pengguna' }
        ]}
      >
        <ManagerUserManagement />
      </DashboardLayout>
    </ProtectedRoute>
  );
}