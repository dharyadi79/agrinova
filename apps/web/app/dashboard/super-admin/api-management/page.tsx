'use client';

import React from 'react';
import { PERMISSIONS } from '@/types/auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { ApiManagement } from '@/components/dashboard/api-management';

export default function ApiManagementPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.SUPER_ADMIN_ALL]}
    >
      <SuperAdminLayout
        title="API Management"
        description="Manage API keys and integrations for internal systems (Timbangan, Grading, Finance, HRIS)"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'API Management' }
        ]}
      >
        <ApiManagement />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}