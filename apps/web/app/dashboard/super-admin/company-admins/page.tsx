'use client';

import React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  UserCheck,
  Plus,
  Search,
  Filter,
  Edit,
  Trash2,
  MoreHorizontal,
  UserPlus,
  Building,
  Users,
  Calendar,
  Mail,
  Phone,
  Shield,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Eye,
  Download,
  UserX
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { CompanyAdmin, Company, User, PERMISSIONS, AreaManagerCompanyAssignment } from '@/types/auth';
import { useToast } from '@/hooks/use-toast';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { mockCompanyDataService } from '@/lib/data/mock-company-data';
import { MultiSelect, MultiSelectOption } from '@/components/ui/multi-select';

interface CompanyAdminFormData {
  userId: string;
  companyId: string;
  canManageEstate: boolean;
  canManageDivisi: boolean;
  canManageBlocks: boolean;
  canManageUsers: boolean;
  canManageEmployees: boolean;
}

interface AreaManagerFormData {
  userId: string;
  assignedCompanies: string[];
  canViewReports: boolean;
  canManageUsers: boolean;
  canAccessSystemLogs: boolean;
  canExportData: boolean;
}

// Mock company admins data
const mockCompanyAdmins: CompanyAdmin[] = [
  {
    id: 'ca_1',
    userId: 'user_2',
    companyId: 'comp_1',
    canManageEstate: true,
    canManageDivisi: true,
    canManageBlocks: true,
    canManageUsers: true,
    canManageEmployees: true,
    createdAt: new Date('2024-01-05'),
    updatedAt: new Date('2024-01-05'),
    createdBy: 'super_1',
    user: {
      id: 'user_2',
      email: 'admin.sawit@palmindo.com',
      name: 'Budi Santoso',
      role: 'company_admin',
      permissions: [],
      createdAt: new Date('2024-01-05'),
      employeeId: 'ADM001',
      phoneNumber: '+6281234567891',
      position: 'Company Admin',
      status: 'active',
    },
    company: {
      id: 'comp_1',
      code: 'PAL001',
      name: 'PT Palmindo Sejahtera',
      isActive: true,
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    }
  },
  {
    id: 'ca_2',
    userId: 'user_8',
    companyId: 'comp_2',
    canManageEstate: true,
    canManageDivisi: false,
    canManageBlocks: false,
    canManageUsers: true,
    canManageEmployees: false,
    createdAt: new Date('2024-01-10'),
    updatedAt: new Date('2024-01-10'),
    createdBy: 'super_1',
    user: {
      id: 'user_8',
      email: 'admin@sawit-makmur.com',
      name: 'Sarah Wijayanti',
      role: 'company_admin',
      permissions: [],
      createdAt: new Date('2024-01-08'),
      employeeId: 'ADM002',
      phoneNumber: '+6281234567897',
      position: 'Company Administrator',
      status: 'active',
    },
    company: {
      id: 'comp_2',
      code: 'SAW001',
      name: 'PT Sawit Makmur',
      isActive: true,
      createdAt: new Date('2024-01-05'),
      updatedAt: new Date('2024-01-05'),
    }
  },
];

// Mock Area Manager assignments
const mockAreaManagerAssignments: AreaManagerCompanyAssignment[] = [
  {
    id: 'ama_1',
    userId: 'user_11',
    companyId: 'comp_1',
    canViewReports: true,
    canManageUsers: true,
    canAccessSystemLogs: true,
    canExportData: true,
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-15'),
    createdBy: 'super_1',
    user: {
      id: 'user_11',
      email: 'area.manager@palmindo.com',
      name: 'Deddy Prasetyo',
      role: 'area_manager',
      permissions: [],
      createdAt: new Date('2024-01-10'),
      employeeId: 'ARM001',
      phoneNumber: '+6281234567900',
      position: 'Area Manager',
      status: 'active',
      assignedCompanies: ['comp_1', 'comp_2'],
      assignedCompanyNames: ['PT Palmindo Sejahtera', 'PT Sawit Makmur'],
    },
    company: {
      id: 'comp_1',
      code: 'PAL001',
      name: 'PT Palmindo Sejahtera',
      isActive: true,
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    }
  },
  {
    id: 'ama_2',
    userId: 'user_11',
    companyId: 'comp_2',
    canViewReports: true,
    canManageUsers: false,
    canAccessSystemLogs: true,
    canExportData: false,
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-15'),
    createdBy: 'super_1',
    user: {
      id: 'user_11',
      email: 'area.manager@palmindo.com',
      name: 'Deddy Prasetyo',
      role: 'area_manager',
      permissions: [],
      createdAt: new Date('2024-01-10'),
      employeeId: 'ARM001',
      phoneNumber: '+6281234567900',
      position: 'Area Manager',
      status: 'active',
      assignedCompanies: ['comp_1', 'comp_2'],
      assignedCompanyNames: ['PT Palmindo Sejahtera', 'PT Sawit Makmur'],
    },
    company: {
      id: 'comp_2',
      code: 'SAW001',
      name: 'PT Sawit Makmur',
      isActive: true,
      createdAt: new Date('2024-01-05'),
      updatedAt: new Date('2024-01-05'),
    }
  },
];

// Mock available users (non-admin users or users without company assignment)
const mockAvailableUsers: User[] = [
  {
    id: 'user_9',
    email: 'manager.estate@example.com',
    name: 'Agus Surianto',
    role: 'manager',
    permissions: [],
    createdAt: new Date('2024-01-15'),
    employeeId: 'MGR002',
    phoneNumber: '+6281234567898',
    position: 'Estate Manager',
    status: 'active',
  },
  {
    id: 'user_10',
    email: 'supervisor@example.com',
    name: 'Rina Sari',
    role: 'asisten',
    permissions: [],
    createdAt: new Date('2024-01-12'),
    employeeId: 'AST002',
    phoneNumber: '+6281234567899',
    position: 'Field Supervisor',
    status: 'active',
  },
  {
    id: 'user_12',
    email: 'area.manager2@agrinova.com',
    name: 'Santi Wulandari',
    role: 'area_manager',
    permissions: [],
    createdAt: new Date('2024-01-18'),
    employeeId: 'ARM002',
    phoneNumber: '+6281234567901',
    position: 'Senior Area Manager',
    status: 'active',
  },
];

function CompanyAdminsContent() {
  const [companyAdmins, setCompanyAdmins] = useState<CompanyAdmin[]>(mockCompanyAdmins);
  const [areaManagerAssignments, setAreaManagerAssignments] = useState<AreaManagerCompanyAssignment[]>(mockAreaManagerAssignments);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>(mockAvailableUsers);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCompany, setFilterCompany] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');

  // Modal states
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showRevokeModal, setShowRevokeModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<CompanyAdmin | null>(null);

  // Area Manager modal states
  const [showAreaManagerAssignModal, setShowAreaManagerAssignModal] = useState(false);
  const [showAreaManagerEditModal, setShowAreaManagerEditModal] = useState(false);
  const [showAreaManagerRevokeModal, setShowAreaManagerRevokeModal] = useState(false);
  const [showAreaManagerDetailsModal, setShowAreaManagerDetailsModal] = useState(false);
  const [selectedAreaManager, setSelectedAreaManager] = useState<AreaManagerCompanyAssignment | null>(null);

  // Form states
  const [formData, setFormData] = useState<CompanyAdminFormData>({
    userId: '',
    companyId: '',
    canManageEstate: true,
    canManageDivisi: true,
    canManageBlocks: true,
    canManageUsers: true,
    canManageEmployees: true,
  });

  // Area Manager form state
  const [areaManagerFormData, setAreaManagerFormData] = useState<AreaManagerFormData>({
    userId: '',
    assignedCompanies: [],
    canViewReports: true,
    canManageUsers: true,
    canAccessSystemLogs: false,
    canExportData: false,
  });

  const { toast } = useToast();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const companiesData = await mockCompanyDataService.getCompanies();
      setCompanies(companiesData);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal memuat data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAssignAdmin = async () => {
    try {
      if (!formData.userId || !formData.companyId) {
        toast({
          title: 'Error',
          description: 'User dan perusahaan wajib dipilih',
          variant: 'destructive',
        });
        return;
      }

      // Check if user is already assigned to this company
      if (companyAdmins.some(ca => ca.userId === formData.userId && ca.companyId === formData.companyId)) {
        toast({
          title: 'Error',
          description: 'User sudah menjadi admin untuk perusahaan ini',
          variant: 'destructive',
        });
        return;
      }

      const selectedUser = availableUsers.find(u => u.id === formData.userId);
      const selectedCompany = companies.find(c => c.id === formData.companyId);

      if (!selectedUser || !selectedCompany) {
        toast({
          title: 'Error',
          description: 'User atau perusahaan tidak valid',
          variant: 'destructive',
        });
        return;
      }

      const newCompanyAdmin: CompanyAdmin = {
        id: `ca_${Date.now()}`,
        ...formData,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'super_1', // Current user ID
        user: selectedUser,
        company: selectedCompany,
      };

      setCompanyAdmins([...companyAdmins, newCompanyAdmin]);
      setAvailableUsers(availableUsers.filter(u => u.id !== formData.userId));
      setShowAssignModal(false);
      resetForm();

      toast({
        title: 'Berhasil',
        description: 'Company admin berhasil ditugaskan',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal menugaskan company admin',
        variant: 'destructive',
      });
    }
  };

  const handleEditAdmin = async () => {
    if (!selectedAdmin) return;

    try {
      const updatedAdmin = {
        ...selectedAdmin,
        canManageEstate: formData.canManageEstate,
        canManageDivisi: formData.canManageDivisi,
        canManageBlocks: formData.canManageBlocks,
        canManageUsers: formData.canManageUsers,
        canManageEmployees: formData.canManageEmployees,
        updatedAt: new Date(),
        updatedBy: 'super_1',
      };

      setCompanyAdmins(companyAdmins.map(ca => ca.id === selectedAdmin.id ? updatedAdmin : ca));
      setShowEditModal(false);
      resetForm();
      setSelectedAdmin(null);

      toast({
        title: 'Berhasil',
        description: 'Hak akses company admin berhasil diperbarui',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal memperbarui hak akses',
        variant: 'destructive',
      });
    }
  };

  const handleRevokeAdmin = async () => {
    if (!selectedAdmin) return;

    try {
      // Move user back to available users
      if (selectedAdmin.user) {
        setAvailableUsers([...availableUsers, selectedAdmin.user]);
      }

      setCompanyAdmins(companyAdmins.filter(ca => ca.id !== selectedAdmin.id));
      setShowRevokeModal(false);
      setSelectedAdmin(null);

      toast({
        title: 'Berhasil',
        description: 'Company admin berhasil dicabut',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal mencabut company admin',
        variant: 'destructive',
      });
    }
  };

  const openEditModal = (admin: CompanyAdmin) => {
    setSelectedAdmin(admin);
    setFormData({
      userId: admin.userId,
      companyId: admin.companyId,
      canManageEstate: admin.canManageEstate,
      canManageDivisi: admin.canManageDivisi,
      canManageBlocks: admin.canManageBlocks,
      canManageUsers: admin.canManageUsers,
      canManageEmployees: admin.canManageEmployees,
    });
    setShowEditModal(true);
  };

  const openRevokeModal = (admin: CompanyAdmin) => {
    setSelectedAdmin(admin);
    setShowRevokeModal(true);
  };

  const openDetailsModal = (admin: CompanyAdmin) => {
    setSelectedAdmin(admin);
    setShowDetailsModal(true);
  };

  const resetForm = () => {
    setFormData({
      userId: '',
      companyId: '',
      canManageEstate: true,
      canManageDivisi: true,
      canManageBlocks: true,
      canManageUsers: true,
      canManageEmployees: true,
    });
  };

  const resetAreaManagerForm = () => {
    setAreaManagerFormData({
      userId: '',
      assignedCompanies: [],
      canViewReports: true,
      canManageUsers: true,
      canAccessSystemLogs: false,
      canExportData: false,
    });
  };

  // Area Manager handlers
  const handleAssignAreaManager = async () => {
    try {
      if (!areaManagerFormData.userId || areaManagerFormData.assignedCompanies.length === 0) {
        toast({
          title: 'Error',
          description: 'User dan minimal satu perusahaan wajib dipilih',
          variant: 'destructive',
        });
        return;
      }

      const selectedUser = availableUsers.find(u => u.id === areaManagerFormData.userId);
      if (!selectedUser) {
        toast({
          title: 'Error',
          description: 'User tidak valid',
          variant: 'destructive',
        });
        return;
      }

      if (selectedUser.role !== 'area_manager') {
        toast({
          title: 'Error',
          description: 'Hanya user dengan role Area Manager yang dapat ditugaskan',
          variant: 'destructive',
        });
        return;
      }

      // Check if user is already assigned to any of the selected companies
      const existingAssignments = areaManagerAssignments.filter(ama => 
        ama.userId === areaManagerFormData.userId && 
        areaManagerFormData.assignedCompanies.includes(ama.companyId)
      );
      
      if (existingAssignments.length > 0) {
        toast({
          title: 'Error',
          description: 'User sudah ditugaskan ke salah satu perusahaan yang dipilih',
          variant: 'destructive',
        });
        return;
      }

      // Create assignments for each selected company
      const newAssignments: AreaManagerCompanyAssignment[] = areaManagerFormData.assignedCompanies.map(companyId => {
        const selectedCompany = companies.find(c => c.id === companyId);
        return {
          id: `ama_${Date.now()}_${companyId}`,
          userId: areaManagerFormData.userId,
          companyId,
          canViewReports: areaManagerFormData.canViewReports,
          canManageUsers: areaManagerFormData.canManageUsers,
          canAccessSystemLogs: areaManagerFormData.canAccessSystemLogs,
          canExportData: areaManagerFormData.canExportData,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'super_1',
          user: selectedUser,
          company: selectedCompany,
        };
      });

      setAreaManagerAssignments([...areaManagerAssignments, ...newAssignments]);
      
      // Remove user from available users if this is their first assignment
      const hasExistingAssignments = areaManagerAssignments.some(ama => ama.userId === selectedUser.id);
      if (!hasExistingAssignments) {
        setAvailableUsers(availableUsers.filter(u => u.id !== selectedUser.id));
      }
      
      setShowAreaManagerAssignModal(false);
      resetAreaManagerForm();

      toast({
        title: 'Berhasil',
        description: `Area Manager berhasil ditugaskan ke ${areaManagerFormData.assignedCompanies.length} perusahaan`,
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal menugaskan Area Manager',
        variant: 'destructive',
      });
    }
  };

  const handleEditAreaManager = async () => {
    if (!selectedAreaManager) return;

    try {
      // Find all assignments for this user
      const userAssignments = areaManagerAssignments.filter(ama => ama.userId === selectedAreaManager.userId);
      
      // Create updated assignments based on selected companies
      const updatedAssignments: AreaManagerCompanyAssignment[] = areaManagerFormData.assignedCompanies.map(companyId => {
        const existingAssignment = userAssignments.find(ama => ama.companyId === companyId);
        const selectedCompany = companies.find(c => c.id === companyId);
        
        if (existingAssignment) {
          return {
            ...existingAssignment,
            canViewReports: areaManagerFormData.canViewReports,
            canManageUsers: areaManagerFormData.canManageUsers,
            canAccessSystemLogs: areaManagerFormData.canAccessSystemLogs,
            canExportData: areaManagerFormData.canExportData,
            updatedAt: new Date(),
            updatedBy: 'super_1',
          };
        } else {
          return {
            id: `ama_${Date.now()}_${companyId}`,
            userId: selectedAreaManager.userId,
            companyId,
            canViewReports: areaManagerFormData.canViewReports,
            canManageUsers: areaManagerFormData.canManageUsers,
            canAccessSystemLogs: areaManagerFormData.canAccessSystemLogs,
            canExportData: areaManagerFormData.canExportData,
            createdAt: new Date(),
            updatedAt: new Date(),
            createdBy: 'super_1',
            user: selectedAreaManager.user,
            company: selectedCompany,
          };
        }
      });

      // Remove old assignments for this user and add updated ones
      const otherAssignments = areaManagerAssignments.filter(ama => ama.userId !== selectedAreaManager.userId);
      setAreaManagerAssignments([...otherAssignments, ...updatedAssignments]);
      
      setShowAreaManagerEditModal(false);
      resetAreaManagerForm();
      setSelectedAreaManager(null);

      toast({
        title: 'Berhasil',
        description: 'Penugasan Area Manager berhasil diperbarui',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal memperbarui penugasan Area Manager',
        variant: 'destructive',
      });
    }
  };

  const handleRevokeAreaManager = async () => {
    if (!selectedAreaManager) return;

    try {
      // Remove all assignments for this user
      const updatedAssignments = areaManagerAssignments.filter(ama => ama.userId !== selectedAreaManager.userId);
      setAreaManagerAssignments(updatedAssignments);
      
      // Add user back to available users if they have no more assignments
      if (selectedAreaManager.user) {
        setAvailableUsers([...availableUsers, selectedAreaManager.user]);
      }
      
      setShowAreaManagerRevokeModal(false);
      setSelectedAreaManager(null);

      toast({
        title: 'Berhasil',
        description: 'Area Manager berhasil dicabut dari semua perusahaan',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal mencabut Area Manager',
        variant: 'destructive',
      });
    }
  };

  // Area Manager modal handlers
  const openAreaManagerEditModal = (assignment: AreaManagerCompanyAssignment) => {
    setSelectedAreaManager(assignment);
    
    // Get all companies assigned to this user
    const userAssignments = areaManagerAssignments.filter(ama => ama.userId === assignment.userId);
    const assignedCompanyIds = userAssignments.map(ama => ama.companyId);
    
    setAreaManagerFormData({
      userId: assignment.userId,
      assignedCompanies: assignedCompanyIds,
      canViewReports: assignment.canViewReports,
      canManageUsers: assignment.canManageUsers,
      canAccessSystemLogs: assignment.canAccessSystemLogs,
      canExportData: assignment.canExportData,
    });
    setShowAreaManagerEditModal(true);
  };

  const openAreaManagerRevokeModal = (assignment: AreaManagerCompanyAssignment) => {
    setSelectedAreaManager(assignment);
    setShowAreaManagerRevokeModal(true);
  };

  const openAreaManagerDetailsModal = (assignment: AreaManagerCompanyAssignment) => {
    setSelectedAreaManager(assignment);
    setShowAreaManagerDetailsModal(true);
  };

  const filteredCompanyAdmins = companyAdmins.filter(admin => {
    const matchesSearch = admin.user?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         admin.user?.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         admin.company?.name.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCompany = filterCompany === 'all' || admin.companyId === filterCompany;
    const matchesStatus = filterStatus === 'all' || 
                         (filterStatus === 'active' && admin.user?.status === 'active') ||
                         (filterStatus === 'inactive' && admin.user?.status !== 'active');
    
    return matchesSearch && matchesCompany && matchesStatus;
  });

  // Get unique Area Managers for filtering
  const uniqueAreaManagers = Array.from(
    new Map(areaManagerAssignments.map(ama => [ama.userId, ama])).values()
  );

  const filteredAreaManagers = uniqueAreaManagers.filter(assignment => {
    const matchesSearch = assignment.user?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         assignment.user?.email.toLowerCase().includes(searchTerm.toLowerCase());
    
    const userAssignments = areaManagerAssignments.filter(ama => ama.userId === assignment.userId);
    const matchesCompany = filterCompany === 'all' || userAssignments.some(ama => ama.companyId === filterCompany);
    const matchesStatus = filterStatus === 'all' || 
                         (filterStatus === 'active' && assignment.user?.status === 'active') ||
                         (filterStatus === 'inactive' && assignment.user?.status !== 'active');
    
    return matchesSearch && matchesCompany && matchesStatus;
  });

  // Statistics
  const stats = {
    total: companyAdmins.length,
    active: companyAdmins.filter(ca => ca.user?.status === 'active' || !ca.user?.status).length,
    companies: new Set(companyAdmins.map(ca => ca.companyId)).size,
    availableUsers: availableUsers.length,
    areaManagers: uniqueAreaManagers.length,
    activeAreaManagers: uniqueAreaManagers.filter(ama => ama.user?.status === 'active' || !ama.user?.status).length,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Company Admins</h1>
          <p className="text-gray-600 mt-1">
            Manajemen penugasan company admin untuk setiap perusahaan
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export Data
          </Button>
          <Button onClick={() => setShowAssignModal(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Tugaskan Admin
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Admins</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Aktif</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.active}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Perusahaan Terlayani</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.companies}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">User Tersedia</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.availableUsers}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="admins" className="space-y-6">
        <TabsList>
          <TabsTrigger value="admins">Company Admins</TabsTrigger>
          <TabsTrigger value="area-managers">Area Managers</TabsTrigger>
          <TabsTrigger value="permissions">Permission Matrix</TabsTrigger>
        </TabsList>

        <TabsContent value="admins" className="space-y-6">
          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Cari nama admin, email, atau perusahaan..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <div className="flex gap-2">
                  <Select value={filterCompany} onValueChange={setFilterCompany}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Perusahaan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Perusahaan</SelectItem>
                      {companies.map((company) => (
                        <SelectItem key={company.id} value={company.id}>{company.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value as any)}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Status</SelectItem>
                      <SelectItem value="active">Aktif</SelectItem>
                      <SelectItem value="inactive">Tidak Aktif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Company Admins List */}
          <Card>
            <CardHeader>
              <CardTitle>Daftar Company Admins ({filteredCompanyAdmins.length})</CardTitle>
              <CardDescription>
                Admin yang ditugaskan untuk mengelola perusahaan
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredCompanyAdmins.map((admin) => (
                  <div key={admin.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                    <div className="flex items-center space-x-4 flex-1">
                      <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                        <UserCheck className="h-6 w-6 text-blue-600" />
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center space-x-3">
                          <h3 className="font-medium text-gray-900">{admin.user?.name}</h3>
                          <Badge variant="outline" className="bg-blue-50 text-blue-800 border-blue-200">
                            Company Admin
                          </Badge>
                          <Badge className={
                            admin.user?.status === 'active' ? 'bg-green-100 text-green-800 border-green-200' : 
                            'bg-gray-100 text-gray-800 border-gray-200'
                          }>
                            {admin.user?.status === 'active' ? 'Aktif' : 'Tidak Aktif'}
                          </Badge>
                        </div>
                        
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center text-sm text-gray-600">
                            <Mail className="h-3 w-3 mr-1" />
                            {admin.user?.email}
                          </div>
                          
                          <div className="flex items-center text-sm text-gray-600">
                            <Building className="h-3 w-3 mr-1" />
                            {admin.company?.name} ({admin.company?.code})
                          </div>
                          
                          {admin.user?.phoneNumber && (
                            <div className="flex items-center text-sm text-gray-600">
                              <Phone className="h-3 w-3 mr-1" />
                              {admin.user.phoneNumber}
                            </div>
                          )}
                          
                          {/* Permission summary */}
                          <div className="flex flex-wrap gap-1 mt-2">
                            {admin.canManageEstate && (
                              <Badge variant="secondary" className="text-xs">Estate</Badge>
                            )}
                            {admin.canManageDivisi && (
                              <Badge variant="secondary" className="text-xs">Divisi</Badge>
                            )}
                            {admin.canManageBlocks && (
                              <Badge variant="secondary" className="text-xs">Blok</Badge>
                            )}
                            {admin.canManageUsers && (
                              <Badge variant="secondary" className="text-xs">Users</Badge>
                            )}
                            {admin.canManageEmployees && (
                              <Badge variant="secondary" className="text-xs">Karyawan</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openDetailsModal(admin)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditModal(admin)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit Hak Akses
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            onClick={() => openRevokeModal(admin)}
                            className="text-red-600"
                          >
                            <UserX className="h-4 w-4 mr-2" />
                            Cabut Admin
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                ))}

                {filteredCompanyAdmins.length === 0 && (
                  <div className="text-center py-12">
                    <UserCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Tidak ada company admin
                    </h3>
                    <p className="text-gray-600 mb-4">
                      {searchTerm || filterCompany !== 'all' || filterStatus !== 'all'
                        ? 'Tidak ditemukan admin yang sesuai dengan filter'
                        : 'Belum ada company admin yang ditugaskan'
                      }
                    </p>
                    {!searchTerm && filterCompany === 'all' && filterStatus === 'all' && (
                      <Button onClick={() => setShowAssignModal(true)}>
                        <UserPlus className="h-4 w-4 mr-2" />
                        Tugaskan Admin Pertama
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="area-managers" className="space-y-6">
          {/* Area Manager Header */}
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Area Manager Multi-Company Assignment</h2>
              <p className="text-gray-600 mt-1">
                Kelola penugasan Area Manager ke multiple perusahaan
              </p>
            </div>
            <Button onClick={() => setShowAreaManagerAssignModal(true)}>
              <UserPlus className="h-4 w-4 mr-2" />
              Tugaskan Area Manager
            </Button>
          </div>

          {/* Area Managers List */}
          <Card>
            <CardHeader>
              <CardTitle>Daftar Area Managers ({filteredAreaManagers.length})</CardTitle>
              <CardDescription>
                Area Manager yang ditugaskan ke multiple perusahaan
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredAreaManagers.map((areaManager) => {
                  const userAssignments = areaManagerAssignments.filter(ama => ama.userId === areaManager.userId);
                  const assignedCompanyNames = userAssignments.map(ama => ama.company?.name).filter(Boolean);
                  
                  return (
                    <div key={areaManager.userId} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                      <div className="flex items-center space-x-4 flex-1">
                        <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                          <Users className="h-6 w-6 text-red-600" />
                        </div>
                        
                        <div className="flex-1">
                          <div className="flex items-center space-x-3">
                            <h3 className="font-medium text-gray-900">{areaManager.user?.name}</h3>
                            <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">
                              Area Manager
                            </Badge>
                            <Badge className={
                              areaManager.user?.status === 'active' ? 'bg-green-100 text-green-800 border-green-200' : 
                              'bg-gray-100 text-gray-800 border-gray-200'
                            }>
                              {areaManager.user?.status === 'active' ? 'Aktif' : 'Tidak Aktif'}
                            </Badge>
                          </div>
                          
                          <div className="mt-2 space-y-1">
                            <div className="flex items-center text-sm text-gray-600">
                              <Mail className="h-3 w-3 mr-1" />
                              {areaManager.user?.email}
                            </div>
                            
                            <div className="flex items-center text-sm text-gray-600">
                              <Building className="h-3 w-3 mr-1" />
                              {userAssignments.length} Perusahaan: {assignedCompanyNames.join(', ')}
                            </div>
                            
                            {areaManager.user?.phoneNumber && (
                              <div className="flex items-center text-sm text-gray-600">
                                <Phone className="h-3 w-3 mr-1" />
                                {areaManager.user.phoneNumber}
                              </div>
                            )}
                            
                            {/* Permission summary */}
                            <div className="flex flex-wrap gap-1 mt-2">
                              {areaManager.canViewReports && (
                                <Badge variant="secondary" className="text-xs">Reports</Badge>
                              )}
                              {areaManager.canManageUsers && (
                                <Badge variant="secondary" className="text-xs">Manage Users</Badge>
                              )}
                              {areaManager.canAccessSystemLogs && (
                                <Badge variant="secondary" className="text-xs">System Logs</Badge>
                              )}
                            </div>

                            {/* Multi-company badges */}
                            <div className="flex flex-wrap gap-1 mt-2">
                              {userAssignments.slice(0, 3).map((assignment) => (
                                <Badge key={assignment.companyId} variant="outline" className="text-xs bg-blue-50 text-blue-800 border-blue-200">
                                  {assignment.company?.name}
                                </Badge>
                              ))}
                              {userAssignments.length > 3 && (
                                <Badge variant="outline" className="text-xs">
                                  +{userAssignments.length - 3} more
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openAreaManagerDetailsModal(areaManager)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openAreaManagerEditModal(areaManager)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Edit Penugasan
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => openAreaManagerRevokeModal(areaManager)}
                              className="text-red-600"
                            >
                              <UserX className="h-4 w-4 mr-2" />
                              Cabut Semua Penugasan
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  );
                })}

                {filteredAreaManagers.length === 0 && (
                  <div className="text-center py-12">
                    <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Tidak ada Area Manager
                    </h3>
                    <p className="text-gray-600 mb-4">
                      {searchTerm || filterCompany !== 'all' || filterStatus !== 'all'
                        ? 'Tidak ditemukan Area Manager yang sesuai dengan filter'
                        : 'Belum ada Area Manager yang ditugaskan'
                      }
                    </p>
                    {!searchTerm && filterCompany === 'all' && filterStatus === 'all' && (
                      <Button onClick={() => setShowAreaManagerAssignModal(true)}>
                        <UserPlus className="h-4 w-4 mr-2" />
                        Tugaskan Area Manager Pertama
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Matrix Hak Akses</CardTitle>
              <CardDescription>
                Overview hak akses yang dimiliki setiap company admin
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Admin</th>
                      <th className="text-center p-2">Estate</th>
                      <th className="text-center p-2">Divisi</th>
                      <th className="text-center p-2">Blok</th>
                      <th className="text-center p-2">Users</th>
                      <th className="text-center p-2">Karyawan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {companyAdmins.map((admin) => (
                      <tr key={admin.id} className="border-b">
                        <td className="p-2">
                          <div>
                            <div className="font-medium">{admin.user?.name}</div>
                            <div className="text-sm text-gray-500">{admin.company?.name}</div>
                          </div>
                        </td>
                        <td className="text-center p-2">
                          {admin.canManageEstate ? (
                            <CheckCircle className="h-5 w-5 text-green-600 mx-auto" />
                          ) : (
                            <XCircle className="h-5 w-5 text-gray-400 mx-auto" />
                          )}
                        </td>
                        <td className="text-center p-2">
                          {admin.canManageDivisi ? (
                            <CheckCircle className="h-5 w-5 text-green-600 mx-auto" />
                          ) : (
                            <XCircle className="h-5 w-5 text-gray-400 mx-auto" />
                          )}
                        </td>
                        <td className="text-center p-2">
                          {admin.canManageBlocks ? (
                            <CheckCircle className="h-5 w-5 text-green-600 mx-auto" />
                          ) : (
                            <XCircle className="h-5 w-5 text-gray-400 mx-auto" />
                          )}
                        </td>
                        <td className="text-center p-2">
                          {admin.canManageUsers ? (
                            <CheckCircle className="h-5 w-5 text-green-600 mx-auto" />
                          ) : (
                            <XCircle className="h-5 w-5 text-gray-400 mx-auto" />
                          )}
                        </td>
                        <td className="text-center p-2">
                          {admin.canManageEmployees ? (
                            <CheckCircle className="h-5 w-5 text-green-600 mx-auto" />
                          ) : (
                            <XCircle className="h-5 w-5 text-gray-400 mx-auto" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Assign Admin Modal */}
      <Dialog open={showAssignModal} onOpenChange={setShowAssignModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Tugaskan Company Admin</DialogTitle>
            <DialogDescription>
              Pilih user dan perusahaan untuk ditugaskan sebagai company admin.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="userId" className="text-right">User *</Label>
              <Select value={formData.userId} onValueChange={(value) => setFormData({...formData, userId: value})}>
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Pilih user" />
                </SelectTrigger>
                <SelectContent>
                  {availableUsers.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name} - {user.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="companyId" className="text-right">Perusahaan *</Label>
              <Select value={formData.companyId} onValueChange={(value) => setFormData({...formData, companyId: value})}>
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Pilih perusahaan" />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((company) => (
                    <SelectItem key={company.id} value={company.id}>
                      {company.name} ({company.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Permissions */}
            <div className="col-span-4 space-y-4 mt-4">
              <Label>Hak Akses</Label>
              <div className="space-y-3 pl-4">
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="canManageEstate"
                    checked={formData.canManageEstate}
                    onCheckedChange={(checked) => setFormData({...formData, canManageEstate: checked as boolean})}
                  />
                  <Label htmlFor="canManageEstate" className="text-sm">
                    Kelola Estate
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="canManageDivisi"
                    checked={formData.canManageDivisi}
                    onCheckedChange={(checked) => setFormData({...formData, canManageDivisi: checked as boolean})}
                  />
                  <Label htmlFor="canManageDivisi" className="text-sm">
                    Kelola Divisi
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="canManageBlocks"
                    checked={formData.canManageBlocks}
                    onCheckedChange={(checked) => setFormData({...formData, canManageBlocks: checked as boolean})}
                  />
                  <Label htmlFor="canManageBlocks" className="text-sm">
                    Kelola Blok
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="canManageUsers"
                    checked={formData.canManageUsers}
                    onCheckedChange={(checked) => setFormData({...formData, canManageUsers: checked as boolean})}
                  />
                  <Label htmlFor="canManageUsers" className="text-sm">
                    Kelola Users
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="canManageEmployees"
                    checked={formData.canManageEmployees}
                    onCheckedChange={(checked) => setFormData({...formData, canManageEmployees: checked as boolean})}
                  />
                  <Label htmlFor="canManageEmployees" className="text-sm">
                    Kelola Karyawan
                  </Label>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignModal(false)}>
              Batal
            </Button>
            <Button onClick={handleAssignAdmin}>
              Tugaskan Admin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Admin Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Hak Akses</DialogTitle>
            <DialogDescription>
              Perbarui hak akses company admin {selectedAdmin?.user?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="edit-canManageEstate"
                  checked={formData.canManageEstate}
                  onCheckedChange={(checked) => setFormData({...formData, canManageEstate: checked as boolean})}
                />
                <Label htmlFor="edit-canManageEstate" className="text-sm">
                  Kelola Estate
                </Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="edit-canManageDivisi"
                  checked={formData.canManageDivisi}
                  onCheckedChange={(checked) => setFormData({...formData, canManageDivisi: checked as boolean})}
                />
                <Label htmlFor="edit-canManageDivisi" className="text-sm">
                  Kelola Divisi
                </Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="edit-canManageBlocks"
                  checked={formData.canManageBlocks}
                  onCheckedChange={(checked) => setFormData({...formData, canManageBlocks: checked as boolean})}
                />
                <Label htmlFor="edit-canManageBlocks" className="text-sm">
                  Kelola Blok
                </Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="edit-canManageUsers"
                  checked={formData.canManageUsers}
                  onCheckedChange={(checked) => setFormData({...formData, canManageUsers: checked as boolean})}
                />
                <Label htmlFor="edit-canManageUsers" className="text-sm">
                  Kelola Users
                </Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="edit-canManageEmployees"
                  checked={formData.canManageEmployees}
                  onCheckedChange={(checked) => setFormData({...formData, canManageEmployees: checked as boolean})}
                />
                <Label htmlFor="edit-canManageEmployees" className="text-sm">
                  Kelola Karyawan
                </Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditModal(false)}>
              Batal
            </Button>
            <Button onClick={handleEditAdmin}>
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation Modal */}
      <Dialog open={showRevokeModal} onOpenChange={setShowRevokeModal}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Cabut Company Admin</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin mencabut{' '}
              <span className="font-semibold">{selectedAdmin?.user?.name}</span>{' '}
              sebagai admin untuk{' '}
              <span className="font-semibold">{selectedAdmin?.company?.name}</span>?
              Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRevokeModal(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleRevokeAdmin}>
              Ya, Cabut Admin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Detail Company Admin</DialogTitle>
            <DialogDescription>
              Informasi lengkap company admin {selectedAdmin?.user?.name}
            </DialogDescription>
          </DialogHeader>
          {selectedAdmin && (
            <div className="grid gap-6 py-4">
              <div className="flex items-center space-x-4">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                  <UserCheck className="h-8 w-8 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold">{selectedAdmin.user?.name}</h3>
                  <p className="text-gray-600">{selectedAdmin.company?.name}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Email</label>
                    <p className="text-sm">{selectedAdmin.user?.email}</p>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium text-gray-500">Perusahaan</label>
                    <p className="text-sm">{selectedAdmin.company?.name} ({selectedAdmin.company?.code})</p>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium text-gray-500">Tanggal Ditugaskan</label>
                    <p className="text-sm">{selectedAdmin.createdAt.toLocaleDateString('id-ID')}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Hak Akses</label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedAdmin.canManageEstate && (
                        <Badge variant="secondary" className="text-xs">Estate</Badge>
                      )}
                      {selectedAdmin.canManageDivisi && (
                        <Badge variant="secondary" className="text-xs">Divisi</Badge>
                      )}
                      {selectedAdmin.canManageBlocks && (
                        <Badge variant="secondary" className="text-xs">Blok</Badge>
                      )}
                      {selectedAdmin.canManageUsers && (
                        <Badge variant="secondary" className="text-xs">Users</Badge>
                      )}
                      {selectedAdmin.canManageEmployees && (
                        <Badge variant="secondary" className="text-xs">Karyawan</Badge>
                      )}
                    </div>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium text-gray-500">Status User</label>
                    <p className="text-sm">
                      <Badge className={
                        selectedAdmin.user?.status === 'active' ? 'bg-green-100 text-green-800' : 
                        'bg-gray-100 text-gray-800'
                      }>
                        {selectedAdmin.user?.status === 'active' ? 'Aktif' : 'Tidak Aktif'}
                      </Badge>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setShowDetailsModal(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CompanyAdminsPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.COMPANY_ADMIN_ASSIGN]}
    >
      <DashboardLayout
        title="Company Admins"
        description="Manajemen penugasan company admin untuk setiap perusahaan"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'Company Admins' }
        ]}
      >
        <CompanyAdminsContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}