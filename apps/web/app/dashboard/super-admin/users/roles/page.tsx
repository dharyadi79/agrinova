'use client';

import React from 'react';
import { PERMISSIONS } from '@/types/auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Shield, Users, Plus, Edit2, Settings } from 'lucide-react';
import { motion } from 'framer-motion';

function RoleManagementContent() {
  const roles = [
    {
      name: 'Super Admin',
      code: 'super-admin',
      description: 'Complete system control across all companies',
      permissions: 15,
      userCount: 1,
      color: 'bg-red-500',
      isSystemRole: true
    },
    {
      name: 'Company Admin',
      code: 'company-admin',
      description: 'Company-level administration and management',
      permissions: 12,
      userCount: 3,
      color: 'bg-purple-500',
      isSystemRole: true
    },
    {
      name: 'Area Manager',
      code: 'area-manager',
      description: 'Multi-company oversight and coordination',
      permissions: 8,
      userCount: 2,
      color: 'bg-blue-500',
      isSystemRole: true
    },
    {
      name: 'Manager',
      code: 'manager',
      description: 'Estate and division management',
      permissions: 6,
      userCount: 4,
      color: 'bg-green-500',
      isSystemRole: true
    },
    {
      name: 'Asisten',
      code: 'asisten',
      description: 'Field supervision and data approval',
      permissions: 4,
      userCount: 6,
      color: 'bg-yellow-500',
      isSystemRole: true
    },
    {
      name: 'Mandor',
      code: 'mandor',
      description: 'Harvest data collection and recording',
      permissions: 3,
      userCount: 8,
      color: 'bg-orange-500',
      isSystemRole: true
    },
    {
      name: 'Satpam',
      code: 'satpam',
      description: 'Gate security and truck monitoring',
      permissions: 2,
      userCount: 4,
      color: 'bg-gray-500',
      isSystemRole: true
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Role Management
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage user roles and permissions across the system
          </p>
        </div>
        <Button className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Create Custom Role
        </Button>
      </div>

      {/* System Roles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {roles.map((role, index) => (
          <motion.div
            key={role.code}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-lg ${role.color} flex items-center justify-center`}>
                      <Shield className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{role.name}</CardTitle>
                      <CardDescription className="text-sm">
                        {role.description}
                      </CardDescription>
                    </div>
                  </div>
                  {role.isSystemRole && (
                    <Badge variant="secondary" className="text-xs">
                      System
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Permissions</span>
                    <Badge variant="outline">{role.permissions} permissions</Badge>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Active Users</span>
                    <div className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      <span className="font-medium">{role.userCount}</span>
                    </div>
                  </div>
                  <div className="pt-3 border-t flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1">
                      <Edit2 className="h-3 w-3 mr-1" />
                      Edit
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1">
                      <Settings className="h-3 w-3 mr-1" />
                      Permissions
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Permissions Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Permission Matrix</CardTitle>
          <CardDescription>
            Overview of permissions across all roles
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">
            <Shield className="h-16 w-16 mx-auto mb-4 text-gray-300" />
            <p>Detailed permission matrix would be displayed here</p>
            <p className="text-sm mt-1">
              Interactive grid showing which permissions are assigned to each role
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function RoleManagementPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.USER_CREATE]}
    >
      <SuperAdminLayout
        title="Role Management"
        description="Manage user roles and permissions"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'User Management', href: '/dashboard/super-admin/users' },
          { label: 'Role Management' }
        ]}
      >
        <RoleManagementContent />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}