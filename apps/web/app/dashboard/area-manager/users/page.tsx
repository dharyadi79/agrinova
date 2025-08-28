'use client';

import * as React from 'react';

import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { UserManagement } from '@/components/dashboard/user-management';
import { HierarchicalOrgChart } from '@/components/dashboard/hierarchical-org-chart';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PERMISSIONS } from '@/types/auth';

export default function AreaManagerUsersPage() {
  return (
    <ProtectedRoute
      allowedRoles={['area_manager']}
      requiredPermissions={[PERMISSIONS.USER_MANAGE]}
    >
      <DashboardLayout
        title="Kelola Pengguna Regional"
        description="Manajemen pengguna sistem Agrinova lintas estate"
        breadcrumbItems={[
          { label: 'Area Manager', href: '/dashboard/area-manager' },
          { label: 'Kelola Pengguna' }
        ]}
      >
        <div className="space-y-6">
          <Tabs defaultValue="org-chart" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="org-chart">Organizational Chart</TabsTrigger>
              <TabsTrigger value="direct-reports">Direct Reports</TabsTrigger>
              <TabsTrigger value="user-management">User Management</TabsTrigger>
            </TabsList>
            
            <TabsContent value="org-chart" className="space-y-6">
              <HierarchicalOrgChart 
                showContactInfo={true}
                interactive={true}
                expandedByDefault={true}
              />
            </TabsContent>
            
            <TabsContent value="direct-reports" className="space-y-6">
              <HierarchicalOrgChart 
                showContactInfo={true}
                interactive={true}
                expandedByDefault={true}
              />
            </TabsContent>
            
            <TabsContent value="user-management" className="space-y-6">
              <UserManagement showMultiEstate />
            </TabsContent>
          </Tabs>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}