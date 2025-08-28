'use client';

import React, { useState, useEffect } from 'react';
import { PERMISSIONS } from '@/types/auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { motion } from 'framer-motion';
import {
  Users,
  Building2,
  GitBranch,
  Filter,
  Search,
  RefreshCw,
  Download,
  Upload,
  ChevronDown,
  BarChart3,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Grid3X3,
  List,
  Eye,
  Settings
} from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from '@/components/ui/dropdown-menu';

import { AssignmentMatrix } from '@/components/dashboard/assignments/assignment-matrix';
import { AssignmentCards } from '@/components/dashboard/assignments/assignment-cards';
import { AssignmentModal } from '@/components/dashboard/assignments/assignment-modal';
import { BulkActions } from '@/components/dashboard/assignments/bulk-actions';
import { AssignmentAnalytics } from '@/components/dashboard/assignments/assignment-analytics';

import { AssignmentAPI, AssignmentFilters, AssignmentStats } from '@/lib/api/assignment-api';
import { User, Company, Estate, Divisi } from '@/types/auth';

// AssignmentFilters and AssignmentStats are now imported from assignment-api.ts

function CompanyAssignmentsContent() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [estates, setEstates] = useState<Estate[]>([]);
  const [divisions, setDivisions] = useState<Divisi[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'matrix' | 'cards' | 'analytics'>('matrix');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<AssignmentFilters>({
    role: 'all',
    company: 'all',
    status: 'all',
    search: '',
    dateRange: 'all'
  });
  
  const [assignmentModal, setAssignmentModal] = useState({
    open: false,
    mode: 'create' as 'create' | 'edit' | 'bulk',
    userId: null as string | null,
    assignments: [] as string[]
  });

  const [stats, setStats] = useState<AssignmentStats>({
    totalAssignments: 0,
    activeUsers: 0,
    multiAssignedUsers: 0,
    unassignedCompanies: 0,
    conflictCount: 0,
    coveragePercentage: 0
  });

  useEffect(() => {
    loadData();
  }, []);

  // Stats are now loaded with assignment data from the API

  const loadData = async () => {
    try {
      setLoading(true);
      
      const assignmentData = await AssignmentAPI.getAssignments(filters);
      
      setUsers(assignmentData.users);
      setCompanies(assignmentData.companies);
      setEstates(assignmentData.estates);
      setDivisions(assignmentData.divisions);
      setStats(assignmentData.stats);
    } catch (error) {
      console.error('Error loading assignment data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Stats calculation is now handled by the API

  const filteredUsers = users.filter(user => {
    if (filters.role !== 'all' && user.role !== filters.role) return false;
    if (filters.company !== 'all' && 
        !user.assignedCompanies?.includes(filters.company) && 
        user.companyId !== filters.company) return false;
    if (filters.status !== 'all' && user.status !== filters.status) return false;
    if (filters.search && !user.name.toLowerCase().includes(filters.search.toLowerCase()) &&
        !user.email.toLowerCase().includes(filters.search.toLowerCase())) return false;
    return true;
  });

  const handleAssignment = async (userId: string, assignmentType: 'companies' | 'estates' | 'divisions', assignments: string[]) => {
    try {
      await AssignmentAPI.updateAssignment(userId, assignmentType, assignments);
      await loadData(); // Refresh data
    } catch (error) {
      console.error('Error updating assignment:', error);
      // TODO: Add toast notification for error
    }
  };

  const handleBulkAssignment = async (userIds: string[], assignments: string[], assignmentType: 'companies' | 'estates' | 'divisions' = 'companies') => {
    try {
      const result = await AssignmentAPI.bulkUpdateAssignments({
        userIds,
        assignmentType,
        assignments
      });
      
      if (result.success) {
        setSelectedUsers([]);
        await loadData(); // Refresh data
        // TODO: Add success toast notification
      } else {
        console.error('Bulk assignment completed with errors:', result.errors);
        // TODO: Show error details to user
      }
    } catch (error) {
      console.error('Error in bulk assignment:', error);
      // TODO: Add error toast notification
    }
  };

  const exportAssignments = async () => {
    try {
      const result = await AssignmentAPI.exportAssignments({
        format: 'csv',
        filters,
        includeStats: true
      });
      
      // Create download link
      const link = document.createElement('a');
      link.href = result.downloadUrl;
      link.download = result.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // TODO: Add success toast notification
    } catch (error) {
      console.error('Error exporting assignments:', error);
      // TODO: Add error toast notification
    }
  };

  const importAssignments = () => {
    // Create file input for import
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.xlsx,.xls';
    input.onchange = async (event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (file) {
        try {
          const result = await AssignmentAPI.importAssignments(file);
          
          if (result.success) {
            await loadData(); // Refresh data
            // TODO: Show success message with import stats
            console.log(`Imported ${result.imported} assignments`);
          } else {
            // TODO: Show import errors to user
            console.error('Import completed with errors:', result.errors);
          }
        } catch (error) {
          console.error('Error importing assignments:', error);
          // TODO: Add error toast notification
        }
      }
    };
    input.click();
  };

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-96">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
            <span className="text-lg text-gray-600">Loading assignment data...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className="gap-2"
            >
              <Filter className="h-4 w-4" />
              Filters
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <Settings className="h-4 w-4" />
                  Actions
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Data Management</DropdownMenuLabel>
                <DropdownMenuItem onClick={exportAssignments} className="gap-2">
                  <Download className="h-4 w-4" />
                  Export Assignments
                </DropdownMenuItem>
                <DropdownMenuItem onClick={importAssignments} className="gap-2">
                  <Upload className="h-4 w-4" />
                  Import Assignments
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>View Options</DropdownMenuLabel>
                <DropdownMenuItem 
                  onClick={() => setViewMode('matrix')}
                  className={`gap-2 ${viewMode === 'matrix' ? 'bg-blue-50' : ''}`}
                >
                  <Grid3X3 className="h-4 w-4" />
                  Matrix View
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => setViewMode('cards')}
                  className={`gap-2 ${viewMode === 'cards' ? 'bg-blue-50' : ''}`}
                >
                  <List className="h-4 w-4" />
                  Cards View
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => setViewMode('analytics')}
                  className={`gap-2 ${viewMode === 'analytics' ? 'bg-blue-50' : ''}`}
                >
                  <BarChart3 className="h-4 w-4" />
                  Analytics View
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button onClick={loadData} size="sm" className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
        </div>
      </motion.div>

      {/* Statistics Cards */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4"
      >
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="h-4 w-4 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Assignments</p>
                <p className="text-2xl font-bold">{stats.totalAssignments}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Users</p>
                <p className="text-2xl font-bold">{stats.activeUsers}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-purple-100 rounded-lg">
                <GitBranch className="h-4 w-4 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Multi-Assigned</p>
                <p className="text-2xl font-bold">{stats.multiAssignedUsers}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Building2 className="h-4 w-4 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Unassigned</p>
                <p className="text-2xl font-bold">{stats.unassignedCompanies}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-red-100 rounded-lg">
                <AlertTriangle className="h-4 w-4 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Conflicts</p>
                <p className="text-2xl font-bold">{stats.conflictCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-indigo-100 rounded-lg">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Coverage</p>
                <p className="text-2xl font-bold">{stats.coveragePercentage}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Filters Panel */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Filters & Search</CardTitle>
              <CardDescription>
                Filter assignments by role, company, status, or search terms
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="role-filter">Role</Label>
                  <Select
                    value={filters.role}
                    onValueChange={(value) => setFilters({ ...filters, role: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Roles" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Roles</SelectItem>
                      <SelectItem value="area-manager">Area Manager</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                      <SelectItem value="asisten">Asisten</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="company-filter">Company</Label>
                  <Select
                    value={filters.company}
                    onValueChange={(value) => setFilters({ ...filters, company: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Companies" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Companies</SelectItem>
                      {companies.map(company => (
                        <SelectItem key={company.id} value={company.id}>
                          {company.code} - {company.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="status-filter">Status</Label>
                  <Select
                    value={filters.status}
                    onValueChange={(value) => setFilters({ ...filters, status: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="All Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="search">Search</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="search"
                      placeholder="Search users..."
                      value={filters.search}
                      onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="space-y-2 flex items-end">
                  <Button
                    variant="outline"
                    onClick={() => setFilters({
                      role: 'all',
                      company: 'all',
                      status: 'all',
                      search: '',
                      dateRange: 'all'
                    })}
                    className="w-full"
                  >
                    Clear Filters
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Bulk Actions */}
      {selectedUsers.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <BulkActions
            selectedUsers={selectedUsers}
            onClear={() => setSelectedUsers([])}
            onBulkAssign={(assignments) => {
              handleBulkAssignment(selectedUsers, assignments, 'companies');
            }}
            companies={companies}
            estates={estates}
          />
        </motion.div>
      )}

      {/* Main Content */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        {viewMode === 'matrix' && (
          <AssignmentMatrix
            users={filteredUsers}
            companies={companies}
            estates={estates}
            selectedUsers={selectedUsers}
            onSelectionChange={setSelectedUsers}
            onAssignmentChange={handleAssignment}
            onEditAssignment={(userId) => setAssignmentModal({
              open: true,
              mode: 'edit',
              userId,
              assignments: []
            })}
          />
        )}

        {viewMode === 'cards' && (
          <AssignmentCards
            users={filteredUsers}
            companies={companies}
            estates={estates}
            onAssignmentChange={handleAssignment}
            onEditAssignment={(userId) => setAssignmentModal({
              open: true,
              mode: 'edit',
              userId,
              assignments: []
            })}
          />
        )}

        {viewMode === 'analytics' && (
          <AssignmentAnalytics
            users={filteredUsers}
            companies={companies}
            estates={estates}
            stats={stats}
          />
        )}
      </motion.div>

      {/* Assignment Modal */}
      <AssignmentModal
        open={assignmentModal.open}
        mode={assignmentModal.mode}
        userId={assignmentModal.userId}
        users={users}
        companies={companies}
        estates={estates}
        divisions={divisions}
        onClose={() => setAssignmentModal({ ...assignmentModal, open: false })}
        onSave={async (userId, assignmentType, assignments) => {
          await handleAssignment(userId, assignmentType, assignments);
          setAssignmentModal({ ...assignmentModal, open: false });
        }}
      />
    </div>
  );
}

export default function CompanyAssignmentsPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.USER_CREATE, PERMISSIONS.USER_UPDATE]}
    >
      <SuperAdminLayout
        title="Multi-Assignments"
        description="Manage user assignments across companies, estates, and divisions"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'Company Management', href: '/dashboard/super-admin/companies' },
          { label: 'Multi-Assignments' }
        ]}
      >
        <CompanyAssignmentsContent />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}