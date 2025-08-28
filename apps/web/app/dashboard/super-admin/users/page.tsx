'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Users,
  UserPlus,
  Search,
  Filter,
  MoreHorizontal,
  Edit2,
  Trash2,
  Eye,
  Building,
  MapPin,
  Grid3x3,
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Download,
  RefreshCw
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { User, UserRole, PERMISSIONS, USER_ROLE_LABELS } from '@/types/auth';
import { useAuth } from '@/hooks/use-auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { HierarchicalUserForm } from '@/components/dashboard/hierarchical-user-form';
import { AreaManagerAssignmentForm } from '@/components/dashboard/area-manager-assignment-form';
import { UserManagementAPI } from '@/lib/api/user-management-api';

// Helper function to map API user data to frontend User type
const mapApiUserToUser = (apiUser: any): User => ({
  id: apiUser.id,
  email: apiUser.email,
  name: apiUser.fullName || apiUser.name,
  role: apiUser.role,
  avatar: apiUser.avatar,
  company: apiUser.company?.name,
  companyId: apiUser.companyId,
  estate: apiUser.estate || apiUser.assignedEstateNames?.[0],
  divisi: apiUser.divisi || apiUser.assignedDivisionNames?.[0],
  permissions: apiUser.permissions || [],
  createdAt: new Date(apiUser.createdAt),
  lastLogin: apiUser.lastLogin ? new Date(apiUser.lastLogin) : undefined,
  employeeId: apiUser.employeeId,
  phoneNumber: apiUser.phone,
  position: apiUser.position,
  status: apiUser.isActive ? 'active' : 'inactive',
  notes: apiUser.notes,
  assignedEstates: apiUser.assignedEstateIds,
  assignedEstateNames: apiUser.assignedEstateNames,
  assignedDivisions: apiUser.assignedDivisionIds,
  assignedDivisionNames: apiUser.assignedDivisionNames,
  assignedCompanies: apiUser.assignedCompanyIds,
  assignedCompanyNames: apiUser.assignedCompanyNames,
});
import { useToast } from '@/hooks/use-toast';
import { motion } from 'framer-motion';

interface UserStats {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
  byRole: Record<UserRole, number>;
  byCompany: Record<string, number>;
  byEstate: Record<string, number>;
}

interface FilterState {
  search: string;
  role: string;
  company: string;
  estate: string;
  status: string;
}

function SuperAdminUsersContent() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isAreaManagerAssignmentOpen, setIsAreaManagerAssignmentOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    role: 'all',
    company: 'all',
    estate: 'all',
    status: 'all'
  });

  useEffect(() => {
    console.log('🔍 useEffect triggered, currentUser:', currentUser);
    if (currentUser) {
      console.log('🔍 currentUser exists, calling loadUsers');
      loadUsers();
    } else {
      console.log('🔍 currentUser is null/undefined, not calling loadUsers');
    }
  }, [currentUser]);

  useEffect(() => {
    applyFilters();
  }, [users, filters]);

  const loadUsers = async () => {
    console.log('🔍 loadUsers called, currentUser:', currentUser?.name);
    if (!currentUser) {
      console.log('🔍 loadUsers: No currentUser, returning');
      return;
    }
    
    try {
      console.log('🔍 loadUsers: Starting API call...');
      setLoading(true);
      
      // Get users from real API - NO FALLBACK TO MOCK DATA
      const usersResponse = await UserManagementAPI.getUsers({
        limit: 100, // API limit maximum is 100
        page: 1
      });
      
      // Debug logging
      console.log('🔍 Users response:', usersResponse);
      console.log('🔍 Users data:', usersResponse.data);
      console.log('🔍 Is users data array?', Array.isArray(usersResponse.data));
      console.log('🔍 First user sample:', usersResponse.data?.[0]);
      
      // Ensure users data is always an array and map to frontend User type
      const userData = Array.isArray(usersResponse.data) ? usersResponse.data : [];
      console.log('🔍 userData length:', userData.length);
      
      const mappedUsers = userData.map((user, index) => {
        console.log(`🔍 Mapping user ${index}:`, user.name);
        return mapApiUserToUser(user);
      });
      
      console.log('🔍 Mapped users:', mappedUsers);
      console.log('🔍 Mapped users length:', mappedUsers.length);
      setUsers(mappedUsers);
      
      // Generate statistics from user data
      const userStats: UserStats = {
        total: mappedUsers.length,
        active: mappedUsers.filter(u => u.status === 'active').length,
        inactive: mappedUsers.filter(u => u.status === 'inactive').length,
        suspended: mappedUsers.filter(u => u.status === 'suspended').length,
        byRole: mappedUsers.reduce((acc, user) => {
          acc[user.role] = (acc[user.role] || 0) + 1;
          return acc;
        }, {} as Record<UserRole, number>),
        byCompany: mappedUsers.reduce((acc, user) => {
          if (user.company) {
            acc[user.company] = (acc[user.company] || 0) + 1;
          }
          return acc;
        }, {} as Record<string, number>),
        byEstate: mappedUsers.reduce((acc, user) => {
          if (user.estate) {
            acc[user.estate] = (acc[user.estate] || 0) + 1;
          }
          return acc;
        }, {} as Record<string, number>)
      };
      
      console.log('🔍 Generated stats:', userStats);
      setStats(userStats);
    } catch (error) {
      console.error('Failed to load users:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal memuat data pengguna. Pastikan API server berjalan dan Anda sudah login.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    console.log('🔍 =========================');
    console.log('🔍 applyFilters called!');
    console.log('🔍 users:', users);
    console.log('🔍 users is array?', Array.isArray(users));
    console.log('🔍 users length:', users?.length);
    console.log('🔍 filters:', filters);
    
    if (!Array.isArray(users)) {
      console.log('🔍 ❌ Users is not an array, returning');
      return;
    }
    
    if (users.length === 0) {
      console.log('🔍 ❌ Users array is empty, setting empty filtered users');
      setFilteredUsers([]);
      return;
    }
    
    let filtered = [...users];
    console.log('🔍 Initial filtered (copy of users):', filtered.length);

    // Search filter
    if (filters.search) {
      console.log('🔍 Applying search filter:', filters.search);
      const beforeSearch = filtered.length;
      filtered = filtered.filter(user =>
        user.name?.toLowerCase().includes(filters.search.toLowerCase()) ||
        user.email?.toLowerCase().includes(filters.search.toLowerCase()) ||
        user.employeeId?.toLowerCase().includes(filters.search.toLowerCase()) ||
        user.company?.toLowerCase().includes(filters.search.toLowerCase()) ||
        user.estate?.toLowerCase().includes(filters.search.toLowerCase()) ||
        user.divisi?.toLowerCase().includes(filters.search.toLowerCase())
      );
      console.log(`🔍 After search filter: ${beforeSearch} -> ${filtered.length}`);
    }

    // Role filter
    if (filters.role !== 'all') {
      console.log('🔍 Applying role filter:', filters.role);
      const beforeRole = filtered.length;
      filtered = filtered.filter(user => user.role === filters.role);
      console.log(`🔍 After role filter: ${beforeRole} -> ${filtered.length}`);
    }

    // Company filter
    if (filters.company !== 'all') {
      console.log('🔍 Applying company filter:', filters.company);
      const beforeCompany = filtered.length;
      filtered = filtered.filter(user => user.company === filters.company);
      console.log(`🔍 After company filter: ${beforeCompany} -> ${filtered.length}`);
    }

    // Estate filter
    if (filters.estate !== 'all') {
      console.log('🔍 Applying estate filter:', filters.estate);
      const beforeEstate = filtered.length;
      filtered = filtered.filter(user => user.estate === filters.estate);
      console.log(`🔍 After estate filter: ${beforeEstate} -> ${filtered.length}`);
    }

    // Status filter
    if (filters.status !== 'all') {
      console.log('🔍 Applying status filter:', filters.status);
      const beforeStatus = filtered.length;
      filtered = filtered.filter(user => (user.status || 'active') === filters.status);
      console.log(`🔍 After status filter: ${beforeStatus} -> ${filtered.length}`);
    }

    console.log('🔍 ✅ Final filtered users:', filtered);
    console.log('🔍 ✅ Final filtered users length:', filtered.length);
    console.log('🔍 Setting filteredUsers...');
    setFilteredUsers(filtered);
    console.log('🔍 =========================');
  };

  const handleCreateUser = async (userData: Partial<User>) => {
    if (!currentUser) return;
    
    try {
      // Map userData to API format
      const createUserData = {
        username: userData.username || '',
        email: userData.email || '',
        fullName: userData.name || '',
        password: userData.password || 'TempPassword123!', // Should be handled by form
        role: userData.role as any,
        companyId: userData.companyId || currentUser.companyId || '',
        phone: userData.phoneNumber,
        employeeId: userData.employeeId,
        assignedEstateIds: userData.assignedEstates,
        assignedDivisionIds: userData.assignedDivisions,
        assignedCompanyIds: userData.assignedCompanies,
        mustChangePassword: true,
        emailVerified: false,
        isActive: true
      };
      
      const newUser = await UserManagementAPI.createUser(createUserData);
      const mappedNewUser = mapApiUserToUser(newUser);
      setUsers(prev => [...prev, mappedNewUser]);
      setIsAddDialogOpen(false);
      
      toast({
        title: 'Berhasil',
        description: `User ${mappedNewUser.name} berhasil dibuat`,
      });
      
      // Refresh stats
      loadUsers();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal membuat user',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateUser = async (userData: Partial<User>) => {
    if (!currentUser || !selectedUser) return;
    
    try {
      // Map userData to API format
      const updateUserData = {
        fullName: userData.name,
        email: userData.email,
        phone: userData.phoneNumber,
        employeeId: userData.employeeId,
        role: userData.role as any,
        assignedEstateIds: userData.assignedEstates,
        assignedDivisionIds: userData.assignedDivisions,
        assignedCompanyIds: userData.assignedCompanies,
        isActive: userData.status === 'active'
      };
      
      const updatedUser = await UserManagementAPI.updateUser(selectedUser.id, updateUserData);
      const mappedUpdatedUser = mapApiUserToUser(updatedUser);
      
      setUsers(prev => prev.map(u => u.id === selectedUser.id ? mappedUpdatedUser : u));
      setIsEditDialogOpen(false);
      setSelectedUser(null);
      
      toast({
        title: 'Berhasil',
        description: `User ${mappedUpdatedUser.name} berhasil diperbarui`,
      });
      
      // Refresh stats
      loadUsers();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal memperbarui user',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteUser = async () => {
    if (!currentUser || !selectedUser) return;
    
    try {
      await UserManagementAPI.deleteUser(selectedUser.id);
      
      setUsers(prev => prev.filter(u => u.id !== selectedUser.id));
      setIsDeleteDialogOpen(false);
      setSelectedUser(null);
      
      toast({
        title: 'Berhasil',
        description: `User ${selectedUser.name} berhasil dihapus`,
      });
      
      // Refresh stats
      loadUsers();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menghapus user',
        variant: 'destructive',
      });
    }
  };

  const handleAreaManagerAssignment = async () => {
    if (!currentUser || !selectedUser) return;
    
    // This would open the Area Manager assignment dialog
    setIsAreaManagerAssignmentOpen(true);
  };

  const handleAreaManagerAssignmentSubmit = async (assignments: any[]) => {
    if (!currentUser || !selectedUser) return;
    
    try {
      // Update user with new company assignments
      const updateData = {
        assignedCompanyIds: assignments.map(assignment => assignment.companyId)
      };
      
      await UserManagementAPI.updateUser(selectedUser.id, updateData);
      
      setIsAreaManagerAssignmentOpen(false);
      setSelectedUser(null);
      
      // Refresh users to show updated assignments
      await loadUsers();
      
      toast({
        title: 'Berhasil',
        description: `Area Manager assignment untuk ${selectedUser.name} berhasil diperbarui`,
      });
      
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menyimpan assignment',
        variant: 'destructive',
      });
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status || 'active') {
      case 'active':
        return <Badge className="bg-green-100 text-green-800 border-green-200">Aktif</Badge>;
      case 'inactive':
        return <Badge className="bg-gray-100 text-gray-800 border-gray-200">Tidak Aktif</Badge>;
      case 'suspended':
        return <Badge className="bg-red-100 text-red-800 border-red-200">Suspended</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800 border-gray-200">Unknown</Badge>;
    }
  };

  const getRoleBadge = (role: UserRole, user?: User) => {
    const colors = {
      'super-admin': 'bg-purple-100 text-purple-800 border-purple-200',
      'company-admin': 'bg-blue-100 text-blue-800 border-blue-200',
      'area_manager': 'bg-indigo-100 text-indigo-800 border-indigo-200',
      'manager': 'bg-green-100 text-green-800 border-green-200',
      'asisten': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'mandor': 'bg-orange-100 text-orange-800 border-orange-200',
      'satpam': 'bg-red-100 text-red-800 border-red-200',
    };
    
    let label = USER_ROLE_LABELS[role];
    
    // Add multi-company indicator for Area Manager
    if (role === 'area_manager' && user?.assignedCompanies && Array.isArray(user.assignedCompanies) && user.assignedCompanies.length > 1) {
      label += ` (${user.assignedCompanies.length} Companies)`;
    }
    
    return (
      <Badge className={colors[role] || 'bg-gray-100 text-gray-800 border-gray-200'}>
        {label}
      </Badge>
    );
  };

  const getUniqueValues = (field: keyof User) => {
    if (!Array.isArray(users)) return [];
    return Array.from(new Set(users.map(user => user[field]).filter(Boolean)));
  };

  const [manageableRoles, setManageableRoles] = useState<UserRole[]>([]);

  useEffect(() => {
    const loadManageableRoles = async () => {
      try {
        const response = await UserManagementAPI.getManageableRoles();
        setManageableRoles(response.roles);
      } catch (error) {
        console.error('Failed to load manageable roles:', error);
      }
    };
    
    if (currentUser) {
      loadManageableRoles();
    }
  }, [currentUser]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Debug: Add a simple debugging interface
  if (process.env.NODE_ENV === 'development') {
    console.log('🔍 [RENDER] Component render - users:', users?.length, 'filteredUsers:', filteredUsers?.length);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/50 -m-6 p-6">
      {/* Debug Panel - Remove in production */}
      {process.env.NODE_ENV === 'development' && (
        <div className="mb-4 p-4 bg-yellow-100 border border-yellow-300 rounded-lg">
          <h3 className="font-bold text-yellow-800">Debug Info:</h3>
          <p>Users loaded: {users.length}</p>
          <p>Filtered users: {filteredUsers.length}</p>
          <p>Stats: {stats ? 'Loaded' : 'Not loaded'}</p>
          <p>Loading: {loading.toString()}</p>
          <p>Current User: {currentUser?.name || 'NO NAME'} ({currentUser?.role})</p>
          <p>Current User ID: {currentUser?.id || 'NO ID'}</p>
          <p>Current User Object: {JSON.stringify(currentUser)}</p>
          <p>Filter State: {JSON.stringify(filters)}</p>
          
          {users.length > 0 && (
            <div className="mt-2">
              <details>
                <summary className="cursor-pointer text-yellow-700">Sample User Data (users[0])</summary>
                <pre className="mt-2 text-xs overflow-auto bg-white p-2 rounded">
                  {JSON.stringify(users[0], null, 2)}
                </pre>
              </details>
              
              <div className="mt-2">
                <h4 className="font-bold text-yellow-700">User Names List:</h4>
                <div className="text-sm">
                  {users.map((user, idx) => (
                    <span key={user.id}>
                      {idx > 0 && ', '}{user.name} ({user.role})
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
          
          {users.length === 0 && (
            <div className="mt-2 text-red-600 font-bold">
              ❌ No users in main users array!
              <div className="mt-2">
                <button 
                  onClick={() => {
                    console.log('🔍 Manual API test starting...');
                    loadUsers();
                  }}
                  className="px-3 py-1 bg-red-500 text-white rounded text-sm mr-2"
                >
                  Test Load Users API
                </button>
                <button 
                  onClick={async () => {
                    console.log('🔍 Direct API test starting...');
                    console.log('🔍 Local storage tokens:', {
                      accessToken: localStorage.getItem('accessToken') ? 'EXISTS' : 'MISSING',
                      refreshToken: localStorage.getItem('refreshToken') ? 'EXISTS' : 'MISSING'
                    });
                    try {
                      const response = await UserManagementAPI.getUsers({ limit: 5, page: 1 });
                      console.log('🔍 Direct API response:', response);
                      alert('API call successful! Check console for details.');
                    } catch (error) {
                      console.error('🔍 Direct API error:', error);
                      alert('API call failed! Check console for error details.');
                    }
                  }}
                  className="px-3 py-1 bg-blue-500 text-white rounded text-sm"
                >
                  Direct API Test
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Modern Header */}
      <div className="mb-8">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/20 shadow-xl shadow-blue-500/5 p-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
                  <Users className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent">
                    User Management
                  </h1>
                  <p className="text-gray-600 text-sm">
                    {currentUser?.role === 'super_admin' ? 'System-wide user administration' : 'Manage users in your scope'}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <Button 
                variant="outline" 
                size="sm"
                onClick={loadUsers}
                className="bg-white/50 backdrop-blur-sm border-white/20 hover:bg-white/80 transition-all duration-200"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                className="bg-white/50 backdrop-blur-sm border-white/20 hover:bg-white/80 transition-all duration-200"
              >
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
              <Button 
                onClick={() => setIsAddDialogOpen(true)}
                className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 shadow-lg shadow-blue-500/25 transition-all duration-200"
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Add User
              </Button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Modern Statistics Cards */}
      {stats && (
        <div className="mb-8">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {/* Total Users Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="group"
            >
              <div className="relative overflow-hidden bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                      <Users className="h-6 w-6" />
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold">{stats.total}</div>
                      <div className="text-blue-100 text-sm">Total Users</div>
                    </div>
                  </div>
                  <div className="text-blue-100 text-sm">
                    Manageable users in system
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Active Users Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4 }}
              className="group"
            >
              <div className="relative overflow-hidden bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 text-white shadow-lg shadow-green-500/25 hover:shadow-xl hover:shadow-green-500/30 transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                      <CheckCircle className="h-6 w-6" />
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold">{stats.active}</div>
                      <div className="text-green-100 text-sm">Active Users</div>
                    </div>
                  </div>
                  <div className="text-green-100 text-sm">
                    Can access the system
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Inactive Users Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5 }}
              className="group"
            >
              <div className="relative overflow-hidden bg-gradient-to-br from-amber-500 to-amber-600 rounded-2xl p-6 text-white shadow-lg shadow-amber-500/25 hover:shadow-xl hover:shadow-amber-500/30 transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                      <XCircle className="h-6 w-6" />
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold">{stats.inactive}</div>
                      <div className="text-amber-100 text-sm">Inactive</div>
                    </div>
                  </div>
                  <div className="text-amber-100 text-sm">
                    Need attention
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Top Role Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.6 }}
              className="group"
            >
              <div className="relative overflow-hidden bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-6 text-white shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/30 transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                      <Shield className="h-6 w-6" />
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold truncate">
                        {Object.keys(stats.byRole).length > 0 
                          ? USER_ROLE_LABELS[Object.entries(stats.byRole).sort(([,a], [,b]) => b - a)[0][0] as UserRole]
                          : 'N/A'
                        }
                      </div>
                      <div className="text-purple-100 text-sm">Top Role</div>
                    </div>
                  </div>
                  <div className="text-purple-100 text-sm">
                    Most common role type
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      )}

      {/* Modern Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
      >
        <Tabs defaultValue="users" className="space-y-8">
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg shadow-blue-500/5 p-6">
            <TabsList className="grid w-full grid-cols-2 max-w-md mx-auto bg-gray-100/80 backdrop-blur-sm">
              <TabsTrigger 
                value="users" 
                className="data-[state=active]:bg-white data-[state=active]:shadow-sm transition-all duration-200"
              >
                <Users className="h-4 w-4 mr-2" />
                Users List
              </TabsTrigger>
              <TabsTrigger 
                value="analytics"
                className="data-[state=active]:bg-white data-[state=active]:shadow-sm transition-all duration-200"
              >
                <Shield className="h-4 w-4 mr-2" />
                Analytics
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="users" className="space-y-6">
            {/* Modern Filters */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.8 }}
            >
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg shadow-blue-500/5 p-6">
                <div className="flex flex-col space-y-4">
                  {/* Search Bar */}
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <Input
                      placeholder="Search by name, email, or employee ID..."
                      value={filters.search}
                      onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                      className="pl-12 h-12 bg-white/50 border-white/20 rounded-xl text-base placeholder:text-gray-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/50 transition-all duration-200"
                    />
                  </div>
                  
                  {/* Filter Pills */}
                  <div className="flex flex-wrap gap-3">
                    <Select 
                      value={filters.role} 
                      onValueChange={(value) => setFilters(prev => ({ ...prev, role: value }))}
                    >
                      <SelectTrigger className="w-auto min-w-[120px] bg-white/50 border-white/20 rounded-xl hover:bg-white/80 transition-all duration-200">
                        <Filter className="h-4 w-4 mr-2 text-gray-500" />
                        <SelectValue placeholder="All Roles" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-white/20 bg-white/95 backdrop-blur-sm">
                        <SelectItem value="all">All Roles</SelectItem>
                        {manageableRoles.map(role => (
                          <SelectItem key={role} value={role}>
                            {USER_ROLE_LABELS[role]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    <Select 
                      value={filters.company} 
                      onValueChange={(value) => setFilters(prev => ({ ...prev, company: value }))}
                    >
                      <SelectTrigger className="w-auto min-w-[140px] bg-white/50 border-white/20 rounded-xl hover:bg-white/80 transition-all duration-200">
                        <Building className="h-4 w-4 mr-2 text-gray-500" />
                        <SelectValue placeholder="All Companies" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-white/20 bg-white/95 backdrop-blur-sm">
                        <SelectItem value="all">All Companies</SelectItem>
                        {getUniqueValues('company').map(company => (
                          <SelectItem key={company as string} value={company as string}>
                            {company as string}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    
                    <Select 
                      value={filters.status} 
                      onValueChange={(value) => setFilters(prev => ({ ...prev, status: value }))}
                    >
                      <SelectTrigger className="w-auto min-w-[120px] bg-white/50 border-white/20 rounded-xl hover:bg-white/80 transition-all duration-200">
                        <CheckCircle className="h-4 w-4 mr-2 text-gray-500" />
                        <SelectValue placeholder="All Status" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-white/20 bg-white/95 backdrop-blur-sm">
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                        <SelectItem value="suspended">Suspended</SelectItem>
                      </SelectContent>
                    </Select>

                    {/* Results counter */}
                    <div className="ml-auto flex items-center px-4 py-2 bg-blue-50/80 text-blue-700 rounded-xl text-sm font-medium">
                      {filteredUsers.length} of {users.length} users
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* DEBUG: Simple List to test data */}
            {process.env.NODE_ENV === 'development' && (
              <div className="mb-6 p-4 bg-red-100 border border-red-300 rounded-lg">
                <h4 className="font-bold text-red-800 mb-2">DEBUG: Simple User List</h4>
                {filteredUsers.map((user, index) => (
                  <div key={user.id} className="p-2 mb-2 bg-white rounded border">
                    <div className="font-medium">{user.name}</div>
                    <div className="text-sm text-gray-600">{user.email} - {user.role}</div>
                  </div>
                ))}
                {filteredUsers.length === 0 && (
                  <div className="text-red-600">No users found in filteredUsers array</div>
                )}
              </div>
            )}

            {/* Modern Users Grid */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.9 }}
            >
              {(() => {
                console.log('🔍 Rendering users, filteredUsers.length:', filteredUsers.length);
                console.log('🔍 filteredUsers:', filteredUsers);
                return null;
              })()}
              {filteredUsers.length === 0 ? (
                <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg shadow-blue-500/5 p-16 text-center">
                  <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                    <Users className="h-12 w-12 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No users found</h3>
                  <p className="text-gray-500 max-w-sm mx-auto">
                    {filters.search || filters.role !== 'all' || filters.company !== 'all' || filters.status !== 'all'
                      ? 'Try adjusting your search criteria or filters'
                      : 'No users available in your management scope'
                    }
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredUsers.map((user, index) => (
                    <motion.div
                      key={user.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                      className="group"
                    >
                      <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg shadow-blue-500/5 p-6 hover:shadow-xl hover:shadow-blue-500/10 hover:bg-white/90 transition-all duration-300 group-hover:scale-[1.02]">
                        {/* User Avatar & Name */}
                        <div className="flex items-center space-x-4 mb-4">
                          <div className="relative">
                            <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-2xl flex items-center justify-center shadow-lg">
                              <span className="text-white font-bold text-lg">
                                {(user.name || 'U').charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${
                              user.status === 'active' ? 'bg-green-400' : 
                              user.status === 'inactive' ? 'bg-gray-400' : 'bg-red-400'
                            }`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-gray-900 truncate">{user.name}</h3>
                            <p className="text-sm text-gray-500 truncate">{user.email}</p>
                            {user.employeeId && (
                              <p className="text-xs text-gray-400">ID: {user.employeeId}</p>
                            )}
                          </div>
                        </div>

                        {/* Role Badge */}
                        <div className="mb-4">
                          {getRoleBadge(user.role, user)}
                        </div>

                        {/* User Details */}
                        <div className="space-y-2 mb-4">
                          {user.company && (
                            <div className="flex items-center text-sm text-gray-600">
                              <Building className="h-4 w-4 mr-2 text-gray-400" />
                              <span className="truncate">{user.company}</span>
                            </div>
                          )}
                          {user.estate && (
                            <div className="flex items-center text-sm text-gray-600">
                              <MapPin className="h-4 w-4 mr-2 text-gray-400" />
                              <span className="truncate">{user.estate}</span>
                            </div>
                          )}
                          {user.divisi && (
                            <div className="flex items-center text-sm text-gray-600">
                              <Grid3x3 className="h-4 w-4 mr-2 text-gray-400" />
                              <span className="truncate">{user.divisi}</span>
                            </div>
                          )}
                        </div>

                        {/* Status Badge */}
                        <div className="mb-4">
                          {getStatusBadge(user.status)}
                        </div>

                        {/* Action Menu */}
                        <div className="flex justify-end">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-gray-50/50 hover:bg-gray-100/80"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl border-white/20 bg-white/95 backdrop-blur-sm">
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedUser(user);
                                  setIsEditDialogOpen(true);
                                }}
                                className="rounded-lg"
                              >
                                <Edit2 className="h-4 w-4 mr-2" />
                                Edit User
                              </DropdownMenuItem>
                              {user.role === 'area_manager' && currentUser?.role === 'super_admin' && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedUser(user);
                                      handleAreaManagerAssignment();
                                    }}
                                    className="rounded-lg"
                                  >
                                    <Building className="h-4 w-4 mr-2" />
                                    Manage Company Assignment
                                  </DropdownMenuItem>
                                </>
                              )}
                              <DropdownMenuSeparator />
                              {currentUser && (
                                currentUser.role === 'super_admin' || 
                                (currentUser.role === 'area_manager' && ['company_admin', 'manager', 'asisten', 'mandor', 'satpam'].includes(user.role)) ||
                                (currentUser.role === 'company_admin' && ['manager', 'asisten', 'mandor', 'satpam'].includes(user.role)) ||
                                (currentUser.role === 'manager' && ['asisten', 'mandor', 'satpam'].includes(user.role))
                              ) && currentUser.id !== user.id && (
                                <DropdownMenuItem
                                  onClick={() => {
                                    setSelectedUser(user);
                                    setIsDeleteDialogOpen(true);
                                  }}
                                  className="text-red-600 focus:text-red-600 rounded-lg"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete User
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
        </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            {stats && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-8"
              >
                {/* Role Distribution */}
                <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg shadow-blue-500/5 p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl shadow-lg">
                      <Shield className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">Role Distribution</h3>
                      <p className="text-sm text-gray-600">Users by role type</p>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    {Object.entries(stats.byRole).map(([role, count], index) => {
                      const percentage = Math.round((count / stats.total) * 100);
                      return (
                        <motion.div 
                          key={role}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.4 + index * 0.1 }}
                          className="space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              {getRoleBadge(role as UserRole)}
                            </div>
                            <div className="flex items-center space-x-3">
                              <span className="text-sm text-gray-500">{percentage}%</span>
                              <span className="font-semibold text-gray-900">{count}</span>
                            </div>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <motion.div 
                              className="bg-gradient-to-r from-purple-500 to-indigo-600 h-2 rounded-full"
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              transition={{ delay: 0.6 + index * 0.1, duration: 0.8 }}
                            />
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>

                {/* Company Distribution */}
                <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg shadow-blue-500/5 p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl shadow-lg">
                      <Building className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">Company Distribution</h3>
                      <p className="text-sm text-gray-600">Users by company</p>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    {Object.entries(stats.byCompany).map(([company, count], index) => {
                      const percentage = Math.round((count / stats.total) * 100);
                      return (
                        <motion.div 
                          key={company}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.4 + index * 0.1 }}
                          className="space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <div className="w-3 h-3 bg-gradient-to-r from-green-500 to-emerald-600 rounded-full"></div>
                              <span className="text-sm font-medium text-gray-700 truncate">{company}</span>
                            </div>
                            <div className="flex items-center space-x-3">
                              <span className="text-sm text-gray-500">{percentage}%</span>
                              <span className="font-semibold text-gray-900">{count}</span>
                            </div>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <motion.div 
                              className="bg-gradient-to-r from-green-500 to-emerald-600 h-2 rounded-full"
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              transition={{ delay: 0.6 + index * 0.1, duration: 0.8 }}
                            />
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Modern Add User Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white/95 backdrop-blur-sm border-white/20 rounded-2xl">
          <DialogHeader className="border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                <UserPlus className="h-5 w-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-gray-900">Add New User</DialogTitle>
                <DialogDescription className="text-gray-600">
                  Create a new user account with appropriate role and scope
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {currentUser && (
            <HierarchicalUserForm
              onSubmit={handleCreateUser}
              onCancel={() => setIsAddDialogOpen(false)}
              restrictedToCompany={currentUser.role === 'company_admin' ? currentUser.companyId : undefined}
              allowedRoles={manageableRoles}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Modern Edit User Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white/95 backdrop-blur-sm border-white/20 rounded-2xl">
          <DialogHeader className="border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg">
                <Edit2 className="h-5 w-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-gray-900">Edit User</DialogTitle>
                <DialogDescription className="text-gray-600">
                  Update information for {selectedUser?.name}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {currentUser && selectedUser && (
            <HierarchicalUserForm
              user={selectedUser}
              onSubmit={handleUpdateUser}
              onCancel={() => {
                setIsEditDialogOpen(false);
                setSelectedUser(null);
              }}
              restrictedToCompany={currentUser.role === 'company_admin' ? currentUser.companyId : undefined}
              allowedRoles={manageableRoles}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Modern Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="bg-white/95 backdrop-blur-sm border-white/20 rounded-2xl">
          <DialogHeader className="border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-red-500 to-red-600 rounded-lg">
                <Trash2 className="h-5 w-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-gray-900">Delete User</DialogTitle>
                <DialogDescription className="text-gray-600">
                  This action cannot be undone. Are you sure you want to delete {selectedUser?.name}?
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="flex justify-end space-x-3 pt-4">
            <Button 
              variant="outline" 
              onClick={() => setIsDeleteDialogOpen(false)}
              className="bg-white/50 border-white/20 hover:bg-white/80"
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDeleteUser}
              className="bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 shadow-lg shadow-red-500/25"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete User
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modern Area Manager Assignment Dialog */}
      <Dialog open={isAreaManagerAssignmentOpen} onOpenChange={setIsAreaManagerAssignmentOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white/95 backdrop-blur-sm border-white/20 rounded-2xl">
          <DialogHeader className="border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg">
                <Building className="h-5 w-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-gray-900">Manage Company Assignment</DialogTitle>
                <DialogDescription className="text-gray-600">
                  Configure {selectedUser?.name} as Area Manager for multiple companies.
                  Only super-admin can modify these assignments.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          
          <div className="space-y-6 pt-4">
            {/* Modern User Info Card */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-sm">
                    {(selectedUser?.name || 'U').charAt(0).toUpperCase()}
                  </span>
                </div>
                Area Manager Information
              </h3>
              
              <div className="grid grid-cols-2 gap-6 mb-6">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-gray-500">Full Name</label>
                  <p className="text-sm font-medium text-gray-900">{selectedUser?.name}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-gray-500">Email</label>
                  <p className="text-sm text-gray-700">{selectedUser?.email}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-gray-500">Employee ID</label>
                  <p className="text-sm text-gray-700">{selectedUser?.employeeId}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-gray-500">Status</label>
                  <div>{getStatusBadge(selectedUser?.status)}</div>
                </div>
              </div>
              
              {/* Current Company Assignments */}
              <div className="space-y-3">
                <label className="text-sm font-medium text-gray-500">Current Company Assignments</label>
                <div className="flex flex-wrap gap-2">
                  {selectedUser?.assignedCompanies && Array.isArray(selectedUser.assignedCompanies) && selectedUser.assignedCompanies.length > 0 ? (
                    selectedUser.assignedCompanies.map((companyId, index) => (
                      <Badge key={companyId} className="bg-white/80 text-blue-700 border-blue-200 shadow-sm">
                        <Building className="h-3 w-3 mr-1" />
                        {selectedUser.assignedCompanyNames?.[index] || `Company ${companyId}`}
                      </Badge>
                    ))
                  ) : (
                    <p className="text-sm text-gray-500 italic">No company assignments configured yet</p>
                  )}
                </div>
              </div>
            </div>

            {/* Assignment Management Form */}
            {currentUser && selectedUser && (
              <AreaManagerAssignmentForm
                currentUser={currentUser}
                areaManagerUser={selectedUser}
                onSubmit={handleAreaManagerAssignmentSubmit}
                onCancel={() => {
                  setIsAreaManagerAssignmentOpen(false);
                  setSelectedUser(null);
                }}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function SuperAdminUsersPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.USER_READ, PERMISSIONS.USER_MANAGE]}
    >
      <SuperAdminLayout
        title="User Management"
        description="Manage users across the entire Agrinova system"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'User Management' }
        ]}
      >
        <SuperAdminUsersContent />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}