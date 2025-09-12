'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Users,
  UserPlus,
  Search,
  MoreHorizontal,
  Edit2,
  Trash2,
  Building,
  MapPin,
  Grid3x3,
  Shield,
  AlertTriangle,
  CheckCircle,
  Download,
  RefreshCw,
  UserCheck,
  TrendingUp,
  Filter,
  Layout,
  List,
  Eye,
  Settings,
  Network,
  Zap,
  UserX,
  Archive,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  Star,
  Clock,
  Phone,
  Mail
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { User, PERMISSIONS, USER_ROLE_LABELS } from '@/types/auth';
import type { UserRole } from '@/types/auth';
import { useAuth } from '@/hooks/use-auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { HierarchicalUserForm } from '@/components/dashboard/hierarchical-user-form';
import { UserManagementAPI, UserFilters, CreateUserRequest, UpdateUserRequest, BulkUserActionRequest } from '@/lib/api/user-management-api';
import { useToast } from '@/hooks/use-toast';

// Extended User type for form data that includes fields from CreateUserRequest
interface UserFormData extends Partial<User> {
  username?: string;
  password?: string;
  fullName?: string;
  mustChangePassword?: boolean;
  emailVerified?: boolean;
  estateId?: string;
  divisionId?: string;
  assignedEstateIds?: string[];
  assignedDivisionIds?: string[];
  assignedCompanyIds?: string[];
}
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

interface UserStats {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
  byRole: Record<UserRole, number>;
  byEstate: Record<string, number>;
  byDivision: Record<string, number>;
}

interface FilterState {
  search: string;
  role: string;
  estate: string;
  division: string;
  status: string;
  assignmentType: string; // single, multi, all
}

interface BulkOperation {
  selectedUsers: Set<string>;
  operation: 'activate' | 'deactivate' | 'suspend' | 'delete' | null;
}

type ViewMode = 'cards' | 'table';

// Enhanced user card component with progressive disclosure
function UserCard({ 
  user, 
  isSelected, 
  onSelect, 
  onEdit, 
  onDelete, 
  canDelete 
}: {
  user: User;
  isSelected: boolean;
  onSelect: (selected: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  canDelete: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const getStatusColor = (status?: string) => {
    switch (status || 'active') {
      case 'active': return 'bg-green-100 text-green-800 border-green-200';
      case 'inactive': return 'bg-gray-100 text-gray-800 border-gray-200';
      case 'suspended': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getRoleColor = (role: UserRole) => {
    const colors = {
      'super_admin': 'bg-purple-100 text-purple-800 border-purple-200',
      'company_admin': 'bg-blue-100 text-blue-800 border-blue-200',
      'area_manager': 'bg-indigo-100 text-indigo-800 border-indigo-200',
      'manager': 'bg-green-100 text-green-800 border-green-200',
      'asisten': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'mandor': 'bg-orange-100 text-orange-800 border-orange-200',
      'satpam': 'bg-red-100 text-red-800 border-red-200',
    };
    return colors[role as keyof typeof colors] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const hasMultiAssignments = () => {
    return (user.assignedEstateNames && user.assignedEstateNames.length > 1) ||
           (user.assignedDivisionNames && user.assignedDivisionNames.length > 1) ||
           (user.assignedCompanyNames && user.assignedCompanyNames.length > 1);
  };

  const getAssignmentSummary = () => {
    const parts: string[] = [];
    
    if (user.assignedCompanyNames && user.assignedCompanyNames.length > 0) {
      parts.push(`${user.assignedCompanyNames.length} Companies`);
    } else if (user.company) {
      parts.push(typeof user.company === 'string' ? user.company : (user.company as any)?.name || 'Unknown Company');
    }
    
    if (user.assignedEstateNames && user.assignedEstateNames.length > 0) {
      parts.push(`${user.assignedEstateNames.length} Estates`);
    } else if (user.estate) {
      parts.push(typeof user.estate === 'string' ? user.estate : (user.estate as any)?.name || 'Unknown Estate');
    }
    
    if (user.assignedDivisionNames && user.assignedDivisionNames.length > 0) {
      parts.push(`${user.assignedDivisionNames.length} Divisions`);
    } else if (user.divisi) {
      parts.push(typeof user.divisi === 'string' ? user.divisi : (user.divisi as any)?.name || 'Unknown Division');
    }
    
    return parts.join(' • ');
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className={cn(
        "group relative border rounded-lg transition-all duration-200 hover:shadow-md",
        isSelected ? "ring-2 ring-blue-500 bg-blue-50" : "bg-white hover:bg-gray-50",
        user.status === 'suspended' ? "border-red-200" : "border-gray-200"
      )}
    >
      {/* Selection checkbox */}
      <div className="absolute top-3 left-3 z-10">
        <Checkbox
          checked={isSelected}
          onCheckedChange={onSelect}
          className="opacity-0 group-hover:opacity-100 transition-opacity"
        />
      </div>

      {/* Multi-assignment indicator */}
      {hasMultiAssignments() && (
        <div className="absolute top-3 right-3">
          <Badge variant="secondary" className="text-xs bg-purple-100 text-purple-700">
            <Network className="h-3 w-3 mr-1" />
            Multi
          </Badge>
        </div>
      )}

      <CardContent className="p-4 pl-10">
        {/* Header Row */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center space-x-3">
            {/* Avatar */}
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold",
              user.status === 'active' ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"
            )}>
              {(user.name || user.email || 'U').charAt(0).toUpperCase()}
            </div>
            
            {/* Basic Info */}
            <div>
              <h3 className="font-semibold text-gray-900 text-lg">{user.name || 'Unnamed User'}</h3>
              <div className="flex items-center space-x-2 text-sm text-gray-500">
                <Mail className="h-3 w-3" />
                <span>{user.email}</span>
                {user.phoneNumber && (
                  <>
                    <span>•</span>
                    <Phone className="h-3 w-3" />
                    <span>{user.phoneNumber}</span>
                  </>
                )}
              </div>
              {user.employeeId && (
                <div className="text-xs text-gray-400 mt-1">ID: {user.employeeId}</div>
              )}
            </div>
          </div>

          {/* Actions */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Edit2 className="h-4 w-4 mr-2" />
                Edit User
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Eye className="h-4 w-4 mr-2" />
                View Details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {canDelete && (
                <DropdownMenuItem onClick={onDelete} className="text-red-600">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete User
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Role and Status Row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <Badge className={getRoleColor(user.role)}>
              {USER_ROLE_LABELS[user.role]}
            </Badge>
            <Badge className={getStatusColor(user.status)}>
              {user.status === 'active' ? 'Active' : user.status === 'inactive' ? 'Inactive' : 'Suspended'}
            </Badge>
          </div>
          
          {user.lastLogin && (
            <div className="flex items-center text-xs text-gray-500">
              <Clock className="h-3 w-3 mr-1" />
              Last: {new Date(user.lastLogin).toLocaleDateString()}
            </div>
          )}
        </div>

        {/* Assignment Summary */}
        <div className="bg-gray-50 rounded-md p-3 mb-3">
          <div className="text-sm font-medium text-gray-700 mb-2">Assignments</div>
          <div className="text-sm text-gray-600">{getAssignmentSummary()}</div>
        </div>

        {/* Expandable Details */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="border-t pt-3 mt-3 space-y-3">
                {/* Detailed Assignments */}
                {user.assignedCompanyNames && user.assignedCompanyNames.length > 0 && (
                  <div>
                    <div className="flex items-center text-xs font-medium text-gray-700 mb-1">
                      <Building className="h-3 w-3 mr-1" />
                      Companies
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(user.assignedCompanyNames || []).map((company, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {company}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {user.assignedEstateNames && user.assignedEstateNames.length > 0 && (
                  <div>
                    <div className="flex items-center text-xs font-medium text-gray-700 mb-1">
                      <MapPin className="h-3 w-3 mr-1" />
                      Estates
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(user.assignedEstateNames || []).map((estate, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {estate}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {user.assignedDivisionNames && user.assignedDivisionNames.length > 0 && (
                  <div>
                    <div className="flex items-center text-xs font-medium text-gray-700 mb-1">
                      <Grid3x3 className="h-3 w-3 mr-1" />
                      Divisions
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(user.assignedDivisionNames || []).map((division, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {division}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Additional User Info */}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Expand/Collapse Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full mt-2 text-xs text-gray-500 hover:text-gray-700"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="h-3 w-3 mr-1" />
              Show Less
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3 mr-1" />
              Show More
            </>
          )}
        </Button>
      </CardContent>
    </motion.div>
  );
}

// Enhanced filtering component
function SmartFilters({ 
  filters, 
  onFiltersChange, 
  users, 
  manageableRoles,
  currentUser
}: {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  users: User[];
  manageableRoles: UserRole[];
  currentUser: User | null;
}) {
  const getUniqueValues = (field: keyof User) => {
    const values = new Set<string>();
    
    users.forEach(user => {
      const singleValue = user[field];
      if (singleValue) {
        if (typeof singleValue === 'string') {
          values.add(singleValue);
        } else if (typeof singleValue === 'object' && singleValue !== null && 'name' in singleValue) {
          values.add((singleValue as any).name);
        }
      }
      
      // Add multi-assignment values
      if (field === 'estate' && user.assignedEstateNames) {
        user.assignedEstateNames.forEach(estate => {
          values.add(estate);
        });
      }
      
      if (field === 'divisi' && user.assignedDivisionNames) {
        user.assignedDivisionNames.forEach(division => {
          values.add(division);
        });
      }
    });
    
    return Array.from(values).filter(v => v).sort();
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="space-y-4">
          {/* Smart Search */}
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search users... (try 'managers in estate X' or 'active asisten')"
              value={filters.search}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              className="pl-10"
            />
          </div>

          {/* Filter Row */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <Select 
              value={filters.role} 
              onValueChange={(value) => onFiltersChange({ ...filters, role: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {(manageableRoles || []).filter(role => {
                  // Additional frontend filtering for company admin - exclude roles they shouldn't manage
                  if (currentUser?.role === 'company_admin') {
                    const allowedRoles: UserRole[] = ['manager', 'asisten', 'mandor', 'satpam'];
                    return allowedRoles.includes(role);
                  }
                  return true;
                }).map(role => (
                  <SelectItem key={role} value={role}>
                    {USER_ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select 
              value={filters.estate} 
              onValueChange={(value) => onFiltersChange({ ...filters, estate: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Estates" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Estates</SelectItem>
                {getUniqueValues('estate').map(estate => (
                  <SelectItem key={estate} value={estate}>
                    {estate}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select 
              value={filters.division} 
              onValueChange={(value) => onFiltersChange({ ...filters, division: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Divisions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Divisions</SelectItem>
                {getUniqueValues('divisi').map(division => (
                  <SelectItem key={division} value={division}>
                    {division}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select 
              value={filters.status} 
              onValueChange={(value) => onFiltersChange({ ...filters, status: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>

            <Select 
              value={filters.assignmentType} 
              onValueChange={(value) => onFiltersChange({ ...filters, assignmentType: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Assignment Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="single">Single Assignment</SelectItem>
                <SelectItem value="multi">Multi Assignment</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" onClick={() => onFiltersChange({
              search: '', role: 'all', estate: 'all', division: 'all', status: 'all', assignmentType: 'all'
            })}>
              Clear Filters
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Bulk operations component
function BulkOperationsBar({
  bulkOperation,
  onBulkOperation,
  onClearSelection
}: {
  bulkOperation: BulkOperation;
  onBulkOperation: (operation: BulkOperation['operation']) => void;
  onClearSelection: () => void;
}) {
  const selectedCount = bulkOperation.selectedUsers.size;

  if (selectedCount === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <span className="text-sm font-medium text-blue-900">
            {selectedCount} user{selectedCount !== 1 ? 's' : ''} selected
          </span>
          <Button variant="ghost" size="sm" onClick={onClearSelection}>
            Clear Selection
          </Button>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm" onClick={() => onBulkOperation('activate')}>
            <CheckCircle className="h-4 w-4 mr-1" />
            Activate
          </Button>
          <Button variant="outline" size="sm" onClick={() => onBulkOperation('deactivate')}>
            <UserX className="h-4 w-4 mr-1" />
            Deactivate
          </Button>
          <Button variant="outline" size="sm" onClick={() => onBulkOperation('suspend')}>
            <Archive className="h-4 w-4 mr-1" />
            Suspend
          </Button>
          <Button variant="destructive" size="sm" onClick={() => onBulkOperation('delete')}>
            <Trash2 className="h-4 w-4 mr-1" />
            Delete
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function CompanyAdminUsersContent() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  
  const [users, setUsers] = useState<User[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    role: 'all',
    estate: 'all',
    division: 'all',
    status: 'all',
    assignmentType: 'all'
  });

  const [bulkOperation, setBulkOperation] = useState<BulkOperation>({
    selectedUsers: new Set(),
    operation: null
  });

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [users, filters]);

  const loadUsers = async () => {
    if (!currentUser) return;
    
    try {
      setLoading(true);
      
      // Load users with current filters
      const userFilters: UserFilters = {
        page: 1,
        limit: 100, // Maximum allowed by API validation
        search: filters.search || undefined,
        role: filters.role !== 'all' ? filters.role as UserRole : undefined,
        estate: filters.estate !== 'all' ? filters.estate : undefined,
        division: filters.division !== 'all' ? filters.division : undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
        assignmentType: filters.assignmentType !== 'all' ? filters.assignmentType : undefined,
      };
      
      const [usersResponse, userStats] = await Promise.all([
        UserManagementAPI.getUsers(userFilters),
        UserManagementAPI.getUserStatistics(),
      ]);
      
      // Check if response has expected structure
      // Handle case where API returns direct array vs wrapped response
      const userData = Array.isArray(usersResponse) ? usersResponse : usersResponse.data;
      if (!userData) {
        console.error('Invalid users response structure:', usersResponse);
        throw new Error('Invalid response from server');
      }
      
      // Ensure all users have required fields
      const sanitizedUsers = (userData || []).map(user => ({
        ...user,
        name: user.name || user.email?.split('@')[0] || 'Unknown User',
        status: user.status || 'active'
      }));
      
      setUsers(sanitizedUsers);
      // For direct array response, use the array length as total
      const totalCount = Array.isArray(usersResponse) ? usersResponse.length : (usersResponse.pagination?.total || userData?.length || 0);
      setTotalUsers(totalCount);
      setStats(userStats);
    } catch (error) {
      console.error('Failed to load users:', error);
      toast({
        title: 'Error',
        description: 'Gagal memuat data pengguna',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...users];

    // Additional safety layer: Filter out users that company admins should not see
    if (currentUser?.role === 'company_admin') {
      filtered = filtered.filter(user => {
        const allowedRoles: UserRole[] = ['manager', 'asisten', 'mandor', 'satpam'];
        return allowedRoles.includes(user.role);
      });
    }

    // Smart search with natural language support
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(user => {
        // Basic text matching
        const basicMatch = (user.name || '').toLowerCase().includes(searchLower) ||
          user.email.toLowerCase().includes(searchLower) ||
          user.employeeId?.toLowerCase().includes(searchLower) ||
          (typeof user.estate === 'string' ? user.estate : (user.estate as any)?.name)?.toLowerCase().includes(searchLower) ||
          (typeof user.divisi === 'string' ? user.divisi : (user.divisi as any)?.name)?.toLowerCase().includes(searchLower) ||
          user.assignedEstateNames?.some(estate => 
            estate.toLowerCase().includes(searchLower)
          ) ||
          user.assignedDivisionNames?.some(division => 
            division.toLowerCase().includes(searchLower)
          );

        // Natural language patterns
        const roleKeywords = {
          'manager': ['manager', 'mgr'],
          'asisten': ['asisten', 'assistant'],
          'mandor': ['mandor', 'supervisor'],
          'satpam': ['satpam', 'security', 'guard']
        };

        let nlMatch = false;
        Object.entries(roleKeywords).forEach(([role, keywords]) => {
          if (keywords.some(keyword => searchLower.includes(keyword))) {
            nlMatch = user.role === role;
          }
        });

        return basicMatch || nlMatch;
      });
    }

    // Other filters
    if (filters.role !== 'all') {
      filtered = filtered.filter(user => user.role === filters.role);
    }

    if (filters.estate !== 'all') {
      filtered = filtered.filter(user => 
        (typeof user.estate === 'string' ? user.estate : (user.estate as any)?.name) === filters.estate || 
        user.assignedEstateNames?.some(estate => 
          estate === filters.estate
        )
      );
    }

    if (filters.division !== 'all') {
      filtered = filtered.filter(user => 
        (typeof user.divisi === 'string' ? user.divisi : (user.divisi as any)?.name) === filters.division ||
        user.assignedDivisionNames?.some(division => 
          division === filters.division
        )
      );
    }

    if (filters.status !== 'all') {
      filtered = filtered.filter(user => (user.status || 'active') === filters.status);
    }

    if (filters.assignmentType !== 'all') {
      filtered = filtered.filter(user => {
        const hasMultiAssignments = (user.assignedEstateNames && user.assignedEstateNames.length > 1) ||
                                   (user.assignedDivisionNames && user.assignedDivisionNames.length > 1) ||
                                   (user.assignedCompanyNames && user.assignedCompanyNames.length > 1);
        
        return filters.assignmentType === 'multi' ? hasMultiAssignments : !hasMultiAssignments;
      });
    }

    setFilteredUsers(filtered);
  };

  const handleBulkOperation = async (operation: BulkOperation['operation']) => {
    if (!operation || bulkOperation.selectedUsers.size === 0) return;
    
    try {
      const userIds = Array.from(bulkOperation.selectedUsers);
      
      const bulkActionRequest: BulkUserActionRequest = {
        userIds,
        action: operation as any,
      };
      
      const result = await UserManagementAPI.bulkAction(bulkActionRequest);
      
      toast({
        title: 'Success',
        description: result.message,
      });
      
      // Clear selection and reload
      setBulkOperation({ selectedUsers: new Set(), operation: null });
      loadUsers();
    } catch (error) {
      console.error('Bulk operation failed:', error);
      toast({
        title: 'Error',
        description: `Failed to perform ${operation} operation`,
        variant: 'destructive',
      });
    }
  };

  const handleUserSelect = (userId: string, selected: boolean) => {
    const newSelectedUsers = new Set(bulkOperation.selectedUsers);
    if (selected) {
      newSelectedUsers.add(userId);
    } else {
      newSelectedUsers.delete(userId);
    }
    setBulkOperation({ ...bulkOperation, selectedUsers: newSelectedUsers });
  };

  const handleCreateUser = async (userData: UserFormData) => {
    if (!currentUser) return;
    
    try {
      const createUserRequest: CreateUserRequest = {
        username: userData.username || '',
        email: userData.email || '',
        fullName: userData.fullName || userData.name || '',
        password: userData.password || 'ChangeMe123!', // Default password
        role: userData.role || 'mandor',
        companyId: userData.companyId || currentUser.companyId || '',
        phone: userData.phoneNumber,
        employeeId: userData.employeeId,
        estateId: userData.estateId,
        divisionId: userData.divisionId,
        assignedEstateIds: userData.assignedEstateIds,
        assignedDivisionIds: userData.assignedDivisionIds,
        assignedCompanyIds: userData.assignedCompanyIds,
        mustChangePassword: true,
        emailVerified: false,
        isActive: true,
      };
      
      const newUser = await UserManagementAPI.createUser(createUserRequest);
      setIsAddDialogOpen(false);
      
      toast({
        title: 'Berhasil',
        description: `User ${(newUser as any).fullName || newUser.name} berhasil dibuat`,
      });
      
      loadUsers();
    } catch (error) {
      console.error('Create user failed:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal membuat user',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateUser = async (userData: UserFormData) => {
    if (!currentUser || !selectedUser) return;
    
    try {
      const updateUserRequest: UpdateUserRequest = {
        username: userData.username,
        email: userData.email,
        fullName: userData.fullName || userData.name,
        role: userData.role,
        phone: userData.phoneNumber,
        employeeId: userData.employeeId,
        estateId: userData.estateId,
        divisionId: userData.divisionId,
        assignedEstateIds: userData.assignedEstateIds,
        assignedDivisionIds: userData.assignedDivisionIds,
        assignedCompanyIds: userData.assignedCompanyIds,
        emailVerified: userData.emailVerified,
        mustChangePassword: userData.mustChangePassword,
        isActive: userData.status === 'active',
      };
      
      const updatedUser = await UserManagementAPI.updateUser(selectedUser.id, updateUserRequest);
      
      setIsEditDialogOpen(false);
      setSelectedUser(null);
      
      toast({
        title: 'Berhasil',
        description: `User ${(updatedUser as any).fullName || updatedUser.name} berhasil diperbarui`,
      });
      
      loadUsers();
    } catch (error) {
      console.error('Update user failed:', error);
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
      const result = await UserManagementAPI.deleteUser(selectedUser.id);
      
      setIsDeleteDialogOpen(false);
      setSelectedUser(null);
      
      toast({
        title: 'Berhasil',
        description: result.message,
      });
      
      loadUsers();
    } catch (error) {
      console.error('Delete user failed:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menghapus user',
        variant: 'destructive',
      });
    }
  };

  const [manageableRoles, setManageableRoles] = useState<UserRole[]>([]);
  
  // Load manageable roles
  useEffect(() => {
    const loadManageableRoles = async () => {
      if (currentUser) {
        try {
          const rolesData = await UserManagementAPI.getManageableRoles();
          setManageableRoles(rolesData.roles);
        } catch (error) {
          console.error('Failed to load manageable roles:', error);
        }
      }
    };
    
    loadManageableRoles();
  }, [currentUser]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Enhanced Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-600 mt-1">
            Manage users across {(typeof currentUser?.company === 'string' ? currentUser.company : (currentUser?.company as any)?.name) || 'your organization'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center border border-gray-300 rounded-md p-1">
            <Button
              variant={viewMode === 'cards' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('cards')}
            >
              <Layout className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === 'table' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('table')}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
          <Button variant="outline" onClick={loadUsers}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Add User
          </Button>
        </div>
      </div>

      {/* Enhanced Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="relative overflow-hidden">
              <div className="absolute top-0 right-0 w-20 h-20 bg-blue-100 rounded-full -translate-y-10 translate-x-10"></div>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                <Users className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
                <p className="text-xs text-muted-foreground">Across all roles</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <Card className="relative overflow-hidden">
              <div className="absolute top-0 right-0 w-20 h-20 bg-green-100 rounded-full -translate-y-10 translate-x-10"></div>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Users</CardTitle>
                <CheckCircle className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{stats.active}</div>
                <p className="text-xs text-muted-foreground">Can access system</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Card className="relative overflow-hidden">
              <div className="absolute top-0 right-0 w-20 h-20 bg-purple-100 rounded-full -translate-y-10 translate-x-10"></div>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Multi-Assigned</CardTitle>
                <Network className="h-4 w-4 text-purple-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">
                  {filteredUsers.filter(u => 
                    (u.assignedEstateNames && u.assignedEstateNames.length > 1) ||
                    (u.assignedDivisionNames && u.assignedDivisionNames.length > 1) ||
                    (u.assignedCompanyNames && u.assignedCompanyNames.length > 1)
                  ).length}
                </div>
                <p className="text-xs text-muted-foreground">Complex assignments</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Card className="relative overflow-hidden">
              <div className="absolute top-0 right-0 w-20 h-20 bg-red-100 rounded-full -translate-y-10 translate-x-10"></div>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Need Attention</CardTitle>
                <AlertTriangle className="h-4 w-4 text-red-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">{stats.suspended + stats.inactive}</div>
                <p className="text-xs text-muted-foreground">Inactive/suspended</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      )}

      <Tabs defaultValue="users" className="space-y-6">
        <TabsList className="grid grid-cols-3 w-full max-w-md">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="hierarchy">Hierarchy</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-6">
          {/* Smart Filters */}
          <SmartFilters
            filters={filters}
            onFiltersChange={setFilters}
            users={users}
            manageableRoles={manageableRoles}
            currentUser={currentUser}
          />

          {/* Bulk Operations Bar */}
          <BulkOperationsBar
            bulkOperation={bulkOperation}
            onBulkOperation={handleBulkOperation}
            onClearSelection={() => setBulkOperation({ selectedUsers: new Set(), operation: null })}
          />

          {/* User List */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Users ({filteredUsers.length})</CardTitle>
                  <CardDescription>
                    Showing {filteredUsers.length} of {totalUsers} users in {(typeof currentUser?.company === 'string' ? currentUser.company : (currentUser?.company as any)?.name) || 'your organization'}
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-sm">
                  {bulkOperation.selectedUsers.size} selected
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {filteredUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Users className="h-12 w-12 text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No users found</h3>
                  <p className="text-gray-500 text-center max-w-md">
                    {filters.search || filters.role !== 'all' || filters.estate !== 'all' || filters.status !== 'all'
                      ? 'Try adjusting your filters to find more users'
                      : 'Start by adding your first user to the system'
                    }
                  </p>
                  {(!filters.search && filters.role === 'all' && filters.estate === 'all' && filters.status === 'all') && (
                    <Button onClick={() => setIsAddDialogOpen(true)} className="mt-4">
                      <UserPlus className="h-4 w-4 mr-2" />
                      Add First User
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <AnimatePresence>
                    {filteredUsers.map((user) => (
                      <UserCard
                        key={user.id}
                        user={user}
                        isSelected={bulkOperation.selectedUsers.has(user.id)}
                        onSelect={(selected) => handleUserSelect(user.id, selected)}
                        onEdit={() => {
                          setSelectedUser(user);
                          setIsEditDialogOpen(true);
                        }}
                        onDelete={() => {
                          setSelectedUser(user);
                          setIsDeleteDialogOpen(true);
                        }}
                        canDelete={true} // API will handle permission checks
                      />
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          {stats && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Role Distribution</CardTitle>
                  <CardDescription>Number of users by role</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {Object.entries(stats.byRole || {}).map(([role, count]) => {
                      const percentage = stats.total > 0 ? (count / stats.total * 100).toFixed(1) : 0;
                      return (
                        <div key={role} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <Badge className="text-xs">{USER_ROLE_LABELS[role as UserRole]}</Badge>
                            </div>
                            <div className="text-sm font-medium">{count} ({percentage}%)</div>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Estate Distribution</CardTitle>
                  <CardDescription>Number of users by estate</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {Object.entries(stats.byEstate || {}).slice(0, 10).map(([estate, count]) => (
                      <div key={estate} className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <MapPin className="h-4 w-4 text-gray-500" />
                          <span className="text-sm truncate">
                            {estate}
                          </span>
                        </div>
                        <Badge variant="secondary">{count}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="hierarchy" className="space-y-6">
          {/* Similar to original hierarchy view but enhanced */}
          <Card>
            <CardHeader>
              <CardTitle>Organizational Hierarchy</CardTitle>
              <CardDescription>
                User structure within {(typeof currentUser?.company === 'string' ? currentUser.company : (currentUser?.company as any)?.name) || 'your organization'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Hierarchy visualization would go here */}
              <div className="text-center py-8 text-gray-500">
                <Network className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <p>Interactive hierarchy view coming soon</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialogs remain the same as original */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
            <DialogDescription>
              Create a new user in {(typeof currentUser?.company === 'string' ? currentUser.company : (currentUser?.company as any)?.name) || 'your organization'}
            </DialogDescription>
          </DialogHeader>
          {currentUser && (
            <HierarchicalUserForm
              onSubmit={handleCreateUser}
              onCancel={() => setIsAddDialogOpen(false)}
              restrictedToCompany={currentUser.companyId}
              allowedRoles={manageableRoles}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update information for {selectedUser?.name}
            </DialogDescription>
          </DialogHeader>
          {currentUser && selectedUser && (
            <HierarchicalUserForm
              user={selectedUser}
              onSubmit={handleUpdateUser}
              onCancel={() => {
                setIsEditDialogOpen(false);
                setSelectedUser(null);
              }}
              restrictedToCompany={currentUser.companyId}
              allowedRoles={manageableRoles}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {selectedUser?.name}? 
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteUser}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CompanyAdminUsersPage() {
  return (
    <ProtectedRoute
      allowedRoles={['company_admin']}
      requiredPermissions={[PERMISSIONS.USER_READ, PERMISSIONS.USER_MANAGE]}
    >
      <DashboardLayout
        title="User Management"
        description="Manage users in your organization"
        breadcrumbItems={[
          { label: 'Company Admin', href: '/dashboard/company-admin' },
          { label: 'User Management' }
        ]}
      >
        <CompanyAdminUsersContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}