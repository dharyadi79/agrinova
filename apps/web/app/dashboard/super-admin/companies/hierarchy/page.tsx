'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Building, 
  RotateCcw as Refresh, 
  AlertTriangle,
  CheckCircle,
  Users,
  Loader2
} from 'lucide-react';
import { OrganizationalHierarchy } from '@/components/dashboard/organizational-hierarchy';
import { PERMISSIONS } from '@/types/auth';
import { useToast } from '@/hooks/use-toast';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { hierarchyApiService } from '@/lib/api/hierarchy-api';
import { companyApiService } from '@/lib/api/company-api';
import { estateApiService } from '@/lib/api/estate-api';
import { UserManagementAPI } from '@/lib/api/user-management-api';
import { Company, Estate, Divisi, Block, User } from '@/types/auth';

// Define interface for hierarchy data structure used in this component
interface ComponentHierarchyData {
  companies: Company[];
  estates: Estate[];
  divisions: Divisi[];
  blocks: Block[];
  users: User[];
}

function CompanyHierarchyContent() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hierarchyData, setHierarchyData] = useState<ComponentHierarchyData | null>(null);
  const [stats, setStats] = useState({
    totalCompanies: 0,
    totalEstates: 0,
    totalDivisions: 0,
    totalBlocks: 0,
    totalUsers: 0,
    multiAssignmentUsers: 0,
  });
  
  const { toast } = useToast();

  useEffect(() => {
    loadHierarchyData();
  }, []);

  const loadHierarchyData = async () => {
    try {
      setLoading(true);
      
      // Load data in parallel using the existing APIs
      const [companiesResponse, usersResponse, statsResponse] = await Promise.allSettled([
        companyApiService.getCompanies(),
        UserManagementAPI.getUsers({ limit: 1000 }), // Get all users
        hierarchyApiService.getAnalytics().catch(() => null), // Stats may fail if endpoint doesn't exist
      ]);

      // Get companies
      let companies: Company[] = [];
      if (companiesResponse.status === 'fulfilled') {
        const response = companiesResponse.value;
        // Handle both paginated and direct array responses
        if (response.data && Array.isArray(response.data.data)) {
          companies = response.data.data;
        } else if (response.data && Array.isArray(response.data)) {
          companies = response.data;
        } else if (Array.isArray(response)) {
          companies = response;
        }
      }

      // Get users
      const users: User[] = usersResponse.status === 'fulfilled' 
        ? (usersResponse.value.data || [])
        : [];

      // Get complete hierarchy tree and extract estates, divisions, and blocks
      let estates: Estate[] = [];
      let divisions: Divisi[] = [];
      let blocks: Block[] = [];

      try {
        const hierarchyResponse = await hierarchyApiService.getHierarchyTree();
        const hierarchyTree = hierarchyResponse.tree || [];

        // Flatten hierarchy to extract all nodes by type
        const flattenHierarchy = (nodes: any[]): any[] => {
          const result: any[] = [];
          const traverse = (nodeList: any[]) => {
            for (const node of nodeList) {
              result.push(node);
              if (node.children && node.children.length > 0) {
                traverse(node.children);
              }
            }
          };
          traverse(nodes);
          return result;
        };

        const allNodes = flattenHierarchy(hierarchyTree);
        
        estates = allNodes.filter(node => node.type === 'estate') as Estate[];
        divisions = allNodes.filter(node => node.type === 'divisi') as Divisi[];
        blocks = allNodes.filter(node => node.type === 'block') as Block[];
      } catch (error) {
        console.warn('Failed to load hierarchy tree, using empty arrays:', error);
        // Keep empty arrays as fallback
      }

      // Set hierarchy data
      const data: ComponentHierarchyData = {
        companies,
        estates,
        divisions,
        blocks,
        users,
      };

      setHierarchyData(data);

      // Calculate stats
      const multiAssignmentUsers = users.filter(user => 
        (user.assignedCompanies && user.assignedCompanies.length > 1) ||
        (user.assignedEstates && user.assignedEstates.length > 1) ||
        (user.assignedDivisions && user.assignedDivisions.length > 1)
      ).length;

      setStats({
        totalCompanies: companies.length,
        totalEstates: estates.length,
        totalDivisions: divisions.length,
        totalBlocks: blocks.length,
        totalUsers: users.length,
        multiAssignmentUsers,
      });

    } catch (error) {
      console.error('Failed to load hierarchy data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load organizational hierarchy data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadHierarchyData();
      toast({
        title: 'Success',
        description: 'Hierarchy data refreshed successfully',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to refresh hierarchy data',
        variant: 'destructive',
      });
    } finally {
      setRefreshing(false);
    }
  };

  const handleNodeSelect = (node: any) => {
    // Handle node selection for detailed view
    console.log('Selected node:', node);
    toast({
      title: 'Node Selected',
      description: `Selected: ${node.name} (${node.type})`,
    });
  };

  const handleUserSelect = (user: User, node: any) => {
    // Handle user selection for detailed view
    console.log('Selected user:', user, 'in node:', node);
    toast({
      title: 'User Selected',
      description: `Selected: ${user.name} (${user.role})`,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading organizational hierarchy...</p>
        </div>
      </div>
    );
  }

  if (!hierarchyData) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Failed to Load Hierarchy
          </h3>
          <p className="text-gray-600 mb-4">
            Could not load organizational hierarchy data. Please try refreshing.
          </p>
          <Button onClick={handleRefresh} disabled={refreshing}>
            <Refresh className="h-4 w-4 mr-2" />
            {refreshing ? 'Refreshing...' : 'Retry'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Company Hierarchy</h1>
          <p className="text-gray-600 mt-1">
            Complete organizational structure with user assignments and multi-role relationships
          </p>
        </div>
        <Button onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Refresh className="h-4 w-4 mr-2" />
          )}
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Building className="h-4 w-4 text-blue-600" />
              <div>
                <p className="text-2xl font-bold">{stats.totalCompanies}</p>
                <p className="text-xs text-muted-foreground">Companies</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Building className="h-4 w-4 text-green-600" />
              <div>
                <p className="text-2xl font-bold">{stats.totalEstates}</p>
                <p className="text-xs text-muted-foreground">Estates</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Building className="h-4 w-4 text-purple-600" />
              <div>
                <p className="text-2xl font-bold">{stats.totalDivisions}</p>
                <p className="text-xs text-muted-foreground">Divisions</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Building className="h-4 w-4 text-orange-600" />
              <div>
                <p className="text-2xl font-bold">{stats.totalBlocks}</p>
                <p className="text-xs text-muted-foreground">Blocks</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Users className="h-4 w-4 text-indigo-600" />
              <div>
                <p className="text-2xl font-bold">{stats.totalUsers}</p>
                <p className="text-xs text-muted-foreground">Total Users</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-pink-600" />
              <div>
                <p className="text-2xl font-bold">{stats.multiAssignmentUsers}</p>
                <p className="text-xs text-muted-foreground">Multi-Assigned</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Indicator */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm font-medium">Hierarchy Status</span>
              <Badge variant="default" className="bg-green-100 text-green-800">
                Live Data
              </Badge>
            </div>
            <div className="text-xs text-muted-foreground">
              Last updated: {new Date().toLocaleString()}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Organizational Hierarchy Component */}
      <OrganizationalHierarchy
        companies={hierarchyData.companies}
        estates={hierarchyData.estates}
        divisions={hierarchyData.divisions}
        blocks={hierarchyData.blocks}
        users={hierarchyData.users}
        onNodeSelect={handleNodeSelect}
        onUserSelect={handleUserSelect}
      />
    </div>
  );
}

export default function CompanyHierarchyPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.COMPANY_READ]}
    >
      <SuperAdminLayout
        title="Company Hierarchy"
        description="View complete organizational structure and user assignments"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'Companies', href: '/dashboard/super-admin/companies' },
          { label: 'Hierarchy' }
        ]}
      >
        <CompanyHierarchyContent />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}