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
  Mail,
  Calendar,
  MapPin as MapPinIcon,
  Briefcase,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { 
  EmployeeAPI, 
  Employee, 
  CreateEmployeeRequest, 
  UpdateEmployeeRequest, 
  EmployeeFilters,
  EmployeeStatistics,
  EMPLOYEE_TYPE_LABELS 
} from '@/lib/api/employee-api';
import { EmployeeType } from '@prisma/client';
import { EmployeeForm } from '@/components/dashboard/employee-form';

interface FilterState {
  search: string;
  employeeType: string;
  department: string;
  position: string;
  isActive: string;
}

interface BulkOperation {
  selectedEmployees: Set<string>;
  operation: 'activate' | 'deactivate' | 'delete' | null;
}

type ViewMode = 'cards' | 'table';

// Employee card component
function EmployeeCard({ 
  employee, 
  isSelected, 
  onSelect, 
  onEdit, 
  onDelete, 
  canDelete 
}: {
  employee: Employee;
  isSelected: boolean;
  onSelect: (selected: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  canDelete: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const getStatusColor = (isActive: boolean) => {
    return isActive ? 'bg-green-100 text-green-800 border-green-200' : 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getTypeColor = (type: EmployeeType) => {
    const colors = {
      'PERMANENT': 'bg-blue-100 text-blue-800 border-blue-200',
      'CONTRACT': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'DAILY': 'bg-orange-100 text-orange-800 border-orange-200',
      'SEASONAL': 'bg-purple-100 text-purple-800 border-purple-200',
    };
    return colors[type] || 'bg-gray-100 text-gray-800 border-gray-200';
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
        !employee.isActive ? "border-red-200" : "border-gray-200"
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

      <CardContent className="p-4 pl-10">
        {/* Header Row */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center space-x-3">
            {/* Avatar */}
            <div className={cn(
              "w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold",
              employee.isActive ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"
            )}>
              {employee.fullName.charAt(0).toUpperCase()}
            </div>
            
            {/* Basic Info */}
            <div>
              <h3 className="font-semibold text-gray-900 text-lg">{employee.fullName}</h3>
              <div className="flex items-center space-x-2 text-sm text-gray-500">
                <span>#{employee.employeeId}</span>
                {employee.phone && (
                  <>
                    <span>•</span>
                    <Phone className="h-3 w-3" />
                    <span>{employee.phone}</span>
                  </>
                )}
              </div>
              {employee.position && (
                <div className="text-xs text-gray-400 mt-1">{employee.position}</div>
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
                Edit Employee
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Eye className="h-4 w-4 mr-2" />
                View Details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {canDelete && (
                <DropdownMenuItem onClick={onDelete} className="text-red-600">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Employee
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Status and Type Row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <Badge className={getTypeColor(employee.employeeType)}>
              {EMPLOYEE_TYPE_LABELS[employee.employeeType]}
            </Badge>
            <Badge className={getStatusColor(employee.isActive)}>
              {employee.isActive ? 'Aktif' : 'Nonaktif'}
            </Badge>
          </div>
          
          {employee.hireDate && (
            <div className="flex items-center text-xs text-gray-500">
              <Calendar className="h-3 w-3 mr-1" />
              Joined: {new Date(employee.hireDate).toLocaleDateString('id-ID')}
            </div>
          )}
        </div>

        {/* Department & Position Summary */}
        <div className="bg-gray-50 rounded-md p-3 mb-3">
          <div className="text-sm font-medium text-gray-700 mb-2">Details</div>
          <div className="text-sm text-gray-600 space-y-1">
            {employee.department && (
              <div className="flex items-center">
                <Building className="h-3 w-3 mr-2" />
                {employee.department}
              </div>
            )}
            {employee.position && (
              <div className="flex items-center">
                <Briefcase className="h-3 w-3 mr-2" />
                {employee.position}
              </div>
            )}
          </div>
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
                {employee.address && (
                  <div>
                    <div className="flex items-center text-xs font-medium text-gray-700 mb-1">
                      <MapPinIcon className="h-3 w-3 mr-1" />
                      Address
                    </div>
                    <div className="text-sm text-gray-600">{employee.address}</div>
                  </div>
                )}
                
                {employee.birthDate && (
                  <div>
                    <div className="flex items-center text-xs font-medium text-gray-700 mb-1">
                      <Calendar className="h-3 w-3 mr-1" />
                      Birth Date
                    </div>
                    <div className="text-sm text-gray-600">
                      {new Date(employee.birthDate).toLocaleDateString('id-ID')}
                    </div>
                  </div>
                )}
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

// Smart filtering component
function SmartFilters({ 
  filters, 
  onFiltersChange, 
  employees
}: {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
  employees: Employee[];
}) {
  const getUniqueValues = (field: keyof Employee) => {
    const values = new Set<string>();
    
    employees.forEach(employee => {
      const value = employee[field];
      if (value && typeof value === 'string') {
        values.add(value);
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
              placeholder="Search employees... (name, ID, position, department)"
              value={filters.search}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              className="pl-10"
            />
          </div>

          {/* Filter Row */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Select 
              value={filters.employeeType} 
              onValueChange={(value) => onFiltersChange({ ...filters, employeeType: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {Object.entries(EMPLOYEE_TYPE_LABELS).map(([type, label]) => (
                  <SelectItem key={type} value={type}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select 
              value={filters.department} 
              onValueChange={(value) => onFiltersChange({ ...filters, department: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {getUniqueValues('department').map(department => (
                  <SelectItem key={department} value={department}>
                    {department}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select 
              value={filters.position} 
              onValueChange={(value) => onFiltersChange({ ...filters, position: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Positions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Positions</SelectItem>
                {getUniqueValues('position').map(position => (
                  <SelectItem key={position} value={position}>
                    {position}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select 
              value={filters.isActive} 
              onValueChange={(value) => onFiltersChange({ ...filters, isActive: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="true">Active</SelectItem>
                <SelectItem value="false">Inactive</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" onClick={() => onFiltersChange({
              search: '', employeeType: 'all', department: 'all', position: 'all', isActive: 'all'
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
  const selectedCount = bulkOperation.selectedEmployees.size;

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
            {selectedCount} employee{selectedCount !== 1 ? 's' : ''} selected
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
          <Button variant="destructive" size="sm" onClick={() => onBulkOperation('delete')}>
            <Trash2 className="h-4 w-4 mr-1" />
            Delete
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function CompanyAdminEmployeesContent() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [filteredEmployees, setFilteredEmployees] = useState<Employee[]>([]);
  const [stats, setStats] = useState<EmployeeStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    employeeType: 'all',
    department: 'all',
    position: 'all',
    isActive: 'all'
  });

  const [bulkOperation, setBulkOperation] = useState<BulkOperation>({
    selectedEmployees: new Set(),
    operation: null
  });

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [employees, filters]);

  const loadEmployees = async () => {
    if (!currentUser) return;
    
    try {
      setLoading(true);
      
      // Load employees with current filters
      const employeeFilters: EmployeeFilters = {
        page: 1,
        limit: 100, // Maximum allowed by API validation
        search: filters.search || undefined,
        employeeType: filters.employeeType !== 'all' ? filters.employeeType as EmployeeType : undefined,
        department: filters.department !== 'all' ? filters.department : undefined,
        position: filters.position !== 'all' ? filters.position : undefined,
        isActive: filters.isActive !== 'all' ? filters.isActive === 'true' : undefined,
      };
      
      const [employeesResponse, employeeStats] = await Promise.all([
        EmployeeAPI.getEmployees(employeeFilters),
        EmployeeAPI.getEmployeeStatistics(),
      ]);
      
      setEmployees(employeesResponse.data || []);
      setTotalEmployees(employeesResponse.pagination?.total || employeesResponse.data?.length || 0);
      setStats(employeeStats);
    } catch (error) {
      console.error('Failed to load employees:', error);
      toast({
        title: 'Error',
        description: 'Gagal memuat data karyawan',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...employees];

    // Smart search
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(employee => {
        return (employee.fullName || '').toLowerCase().includes(searchLower) ||
          employee.employeeId.toLowerCase().includes(searchLower) ||
          employee.position?.toLowerCase().includes(searchLower) ||
          employee.department?.toLowerCase().includes(searchLower);
      });
    }

    // Other filters
    if (filters.employeeType !== 'all') {
      filtered = filtered.filter(employee => employee.employeeType === filters.employeeType);
    }

    if (filters.department !== 'all') {
      filtered = filtered.filter(employee => employee.department === filters.department);
    }

    if (filters.position !== 'all') {
      filtered = filtered.filter(employee => employee.position === filters.position);
    }

    if (filters.isActive !== 'all') {
      filtered = filtered.filter(employee => employee.isActive === (filters.isActive === 'true'));
    }

    setFilteredEmployees(filtered);
  };

  const handleEmployeeSelect = (employeeId: string, selected: boolean) => {
    const newSelectedEmployees = new Set(bulkOperation.selectedEmployees);
    if (selected) {
      newSelectedEmployees.add(employeeId);
    } else {
      newSelectedEmployees.delete(employeeId);
    }
    setBulkOperation({ ...bulkOperation, selectedEmployees: newSelectedEmployees });
  };

  const handleCreateEmployee = async (employeeData: CreateEmployeeRequest) => {
    try {
      const newEmployee = await EmployeeAPI.createEmployee(employeeData);
      setIsAddDialogOpen(false);
      
      toast({
        title: 'Success',
        description: `Employee ${newEmployee.fullName} has been created successfully`,
      });
      
      loadEmployees();
    } catch (error: any) {
      console.error('Create employee failed:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to create employee',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateEmployee = async (employeeData: UpdateEmployeeRequest) => {
    if (!selectedEmployee) return;
    
    try {
      const updatedEmployee = await EmployeeAPI.updateEmployee(selectedEmployee.id, employeeData);
      
      setIsEditDialogOpen(false);
      setSelectedEmployee(null);
      
      toast({
        title: 'Success',
        description: `Employee ${updatedEmployee.fullName} has been updated successfully`,
      });
      
      loadEmployees();
    } catch (error: any) {
      console.error('Update employee failed:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to update employee',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteEmployee = async () => {
    if (!selectedEmployee) return;
    
    try {
      await EmployeeAPI.deleteEmployee(selectedEmployee.id);
      
      setIsDeleteDialogOpen(false);
      setSelectedEmployee(null);
      
      toast({
        title: 'Success',
        description: `Employee ${selectedEmployee.fullName} has been deleted successfully`,
      });
      
      loadEmployees();
    } catch (error: any) {
      console.error('Delete employee failed:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete employee',
        variant: 'destructive',
      });
    }
  };

  const handleBulkOperation = async (operation: BulkOperation['operation']) => {
    if (!operation || bulkOperation.selectedEmployees.size === 0) return;
    
    try {
      const employeeIds = Array.from(bulkOperation.selectedEmployees);
      
      let updates: Partial<UpdateEmployeeRequest> = {};
      switch (operation) {
        case 'activate':
          updates = { isActive: true };
          break;
        case 'deactivate':
          updates = { isActive: false };
          break;
        case 'delete':
          // Handle delete operation differently as it's not a bulk update
          for (const employeeId of employeeIds) {
            await EmployeeAPI.deleteEmployee(employeeId);
          }
          toast({
            title: 'Success',
            description: `${employeeIds.length} employee(s) deleted successfully`,
          });
          setBulkOperation({ selectedEmployees: new Set(), operation: null });
          loadEmployees();
          return;
      }
      
      const result = await EmployeeAPI.bulkUpdateEmployees({ ids: employeeIds, updates });
      
      toast({
        title: 'Success',
        description: `${result.updated} employee(s) updated successfully`,
      });
      
      // Clear selection and reload
      setBulkOperation({ selectedEmployees: new Set(), operation: null });
      loadEmployees();
    } catch (error: any) {
      console.error('Bulk operation failed:', error);
      toast({
        title: 'Error',
        description: `Failed to perform ${operation} operation`,
        variant: 'destructive',
      });
    }
  };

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
          <h1 className="text-3xl font-bold text-gray-900">Employee Management</h1>
          <p className="text-gray-600 mt-1">
            Manage employees across your organization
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
          <Button variant="outline" onClick={loadEmployees}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Add Employee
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
                <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
                <Users className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
                <p className="text-xs text-muted-foreground">Across all types</p>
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
                <CardTitle className="text-sm font-medium">Active Employees</CardTitle>
                <CheckCircle className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{stats.active}</div>
                <p className="text-xs text-muted-foreground">Currently working</p>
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
                <CardTitle className="text-sm font-medium">Recent Hires</CardTitle>
                <TrendingUp className="h-4 w-4 text-purple-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">{stats.recentHires}</div>
                <p className="text-xs text-muted-foreground">Last 30 days</p>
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
                <CardTitle className="text-sm font-medium">Inactive</CardTitle>
                <AlertTriangle className="h-4 w-4 text-red-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">{stats.inactive}</div>
                <p className="text-xs text-muted-foreground">Need attention</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      )}

      <Tabs defaultValue="employees" className="space-y-6">
        <TabsList className="grid grid-cols-3 w-full max-w-md">
          <TabsTrigger value="employees">Employees</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
        </TabsList>

        <TabsContent value="employees" className="space-y-6">
          {/* Smart Filters */}
          <SmartFilters
            filters={filters}
            onFiltersChange={setFilters}
            employees={employees}
          />

          {/* Bulk Operations Bar */}
          <BulkOperationsBar
            bulkOperation={bulkOperation}
            onBulkOperation={handleBulkOperation}
            onClearSelection={() => setBulkOperation({ selectedEmployees: new Set(), operation: null })}
          />

          {/* Employee List */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Employees ({filteredEmployees.length})</CardTitle>
                  <CardDescription>
                    Showing {filteredEmployees.length} of {totalEmployees} employees in your organization
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-sm">
                  {bulkOperation.selectedEmployees.size} selected
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {filteredEmployees.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Users className="h-12 w-12 text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No employees found</h3>
                  <p className="text-gray-500 text-center max-w-md">
                    {filters.search || filters.employeeType !== 'all' || filters.department !== 'all' || filters.isActive !== 'all'
                      ? 'Try adjusting your filters to find more employees'
                      : 'Start by adding your first employee to the system'
                    }
                  </p>
                  {(!filters.search && filters.employeeType === 'all' && filters.department === 'all' && filters.isActive === 'all') && (
                    <Button onClick={() => setIsAddDialogOpen(true)} className="mt-4">
                      <UserPlus className="h-4 w-4 mr-2" />
                      Add First Employee
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <AnimatePresence>
                    {filteredEmployees.map((employee) => (
                      <EmployeeCard
                        key={employee.id}
                        employee={employee}
                        isSelected={bulkOperation.selectedEmployees.has(employee.id)}
                        onSelect={(selected) => handleEmployeeSelect(employee.id, selected)}
                        onEdit={() => {
                          setSelectedEmployee(employee);
                          setIsEditDialogOpen(true);
                        }}
                        onDelete={() => {
                          setSelectedEmployee(employee);
                          setIsDeleteDialogOpen(true);
                        }}
                        canDelete={true}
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
                  <CardTitle>Employee Type Distribution</CardTitle>
                  <CardDescription>Number of employees by type</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {Object.entries(stats.byType || {}).map(([type, count]) => {
                      const percentage = stats.total > 0 ? (count / stats.total * 100).toFixed(1) : 0;
                      return (
                        <div key={type} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <Badge className="text-xs">{EMPLOYEE_TYPE_LABELS[type as EmployeeType] || type}</Badge>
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
                  <CardTitle>Department Distribution</CardTitle>
                  <CardDescription>Number of employees by department</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {Object.entries(stats.byDepartment || {}).slice(0, 10).map(([department, count]) => (
                      <div key={department} className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <Building className="h-4 w-4 text-gray-500" />
                          <span className="text-sm truncate">
                            {department}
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

        <TabsContent value="departments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Department Overview</CardTitle>
              <CardDescription>
                Employee distribution and organization by departments
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Department overview content would go here */}
              <div className="text-center py-8 text-gray-500">
                <Building className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <p>Department overview coming soon</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Employee Dialogs */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Employee</DialogTitle>
            <DialogDescription>
              Create a new employee record in your organization
            </DialogDescription>
          </DialogHeader>
          <EmployeeForm
            onSubmit={handleCreateEmployee}
            onCancel={() => setIsAddDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Employee</DialogTitle>
            <DialogDescription>
              Update information for {selectedEmployee?.fullName}
            </DialogDescription>
          </DialogHeader>
          {selectedEmployee && (
            <EmployeeForm
              employee={selectedEmployee}
              onSubmit={handleUpdateEmployee}
              onCancel={() => {
                setIsEditDialogOpen(false);
                setSelectedEmployee(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Employee</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {selectedEmployee?.fullName}? 
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteEmployee}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CompanyAdminEmployeesPage() {
  return (
    <ProtectedRoute
      allowedRoles={['company_admin']}
      requiredPermissions={['USER_READ', 'USER_MANAGE']} // Using same permissions as users for now
    >
      <DashboardLayout
        title="Employee Management"
        description="Manage employees in your organization"
        breadcrumbItems={[
          { label: 'Company Admin', href: '/dashboard/company-admin' },
          { label: 'Employee Management' }
        ]}
      >
        <CompanyAdminEmployeesContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}