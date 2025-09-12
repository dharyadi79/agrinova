'use client';

import React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Building, 
  Plus, 
  Search, 
  Eye, 
  Edit, 
  Trash2,
  Filter,
  MoreHorizontal,
  Calendar,
  MapPin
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { companyApiService } from '@/lib/api/company-api';
import { Company, PERMISSIONS } from '@/types/auth';
import { useToast } from '@/hooks/use-toast';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { SuperAdminLayout } from '@/components/layout/super-admin-layout';
import { formatDateSafe } from '@/lib/utils';
import { ClientOnly } from '@/components/ui/client-only';

function CompaniesManagementContent() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [pagination, setPagination] = useState<{
    page: number;
    limit: number;
    total: number;
    pages: number;
  } | null>(null);
  
  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  
  // Form states
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    isActive: true,
  });
  
  const { toast } = useToast();

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      setError(null);
      const response = await companyApiService.getCompanies();
      
      console.log('✅ Companies API response received:', response);
      
      // Fix: Handle the correct API response structure
      // The API returns: { success: true, data: { data: Company[], pagination: {...} } }
      let companiesData: Company[] = [];
      let paginationData = null;
      
      if (response && response.data && response.data.data) {
        // Correct structure: response.data.data contains the companies array
        companiesData = response.data.data;
        paginationData = response.data.pagination;
        console.log('✅ Using companies from response.data.data:', companiesData.length, 'companies');
        console.log('✅ Pagination data:', paginationData);
      } else if (Array.isArray(response)) {
        // Fallback: if response is directly an array
        companiesData = response;
        console.log('✅ Using companies directly from response:', companiesData.length, 'companies');
      } else if (response && response.data && Array.isArray(response.data)) {
        // Alternative: if response.data is an array
        companiesData = response.data;
        console.log('✅ Using companies from response.data:', companiesData.length, 'companies');
      } else {
        console.warn('❌ Unexpected response format:', response);
      }
      
      setCompanies(companiesData);
      setPagination(paginationData);
      console.log('✅ Companies state updated with', companiesData.length, 'companies');
      
    } catch (error) {
      console.error('Failed to load companies:', error);
      setError(error instanceof Error ? error.message : 'Gagal memuat data perusahaan');
      setCompanies([]); // Ensure companies is always an array
      toast({
        title: 'Error',
        description: 'Gagal memuat data perusahaan',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCompany = async () => {
    try {
      if (!formData.code || !formData.name) {
        toast({
          title: 'Error',
          description: 'Kode dan nama perusahaan wajib diisi',
          variant: 'destructive',
        });
        return;
      }

      const response = await companyApiService.createCompany(formData);

      // Handle the correct API response structure based on TypeScript types
      // API returns: ApiResponse<Company> = { success: boolean, data?: Company }
      const newCompany = response?.data;
      if (newCompany && typeof newCompany === 'object' && 'name' in newCompany) {
        // Ensure companies is an array before spreading
        const currentCompanies = Array.isArray(companies) ? companies : [];
        setCompanies([...currentCompanies, newCompany as Company]);
        setShowCreateModal(false);
        resetForm();
        
        toast({
          title: 'Berhasil',
          description: 'Perusahaan baru berhasil ditambahkan',
        });
      } else {
        throw new Error('Invalid response format from server');
      }
    } catch (error) {
      console.error('Create company error:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menambahkan perusahaan',
        variant: 'destructive',
      });
    }
  };

  const handleEditCompany = async () => {
    if (!selectedCompany) return;

    try {
      const response = await companyApiService.updateCompany(selectedCompany.id, formData);

      // Handle the correct API response structure based on TypeScript types
      // API returns: ApiResponse<Company> = { success: boolean, data?: Company }
      const updatedCompany = response?.data;
      if (updatedCompany && 'name' in updatedCompany && updatedCompany.name) {
        // Ensure companies is an array before mapping
        const currentCompanies = Array.isArray(companies) ? companies : [];
        setCompanies(currentCompanies.map(c => c.id === selectedCompany.id ? updatedCompany : c));
        setShowEditModal(false);
        resetForm();
        setSelectedCompany(null);
        
        toast({
          title: 'Berhasil',
          description: 'Data perusahaan berhasil diperbarui',
        });
      } else {
        throw new Error('Invalid response format from server');
      }
    } catch (error) {
      console.error('Update company error:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal memperbarui perusahaan',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteCompany = async () => {
    if (!selectedCompany) return;

    try {
      await companyApiService.deleteCompany(selectedCompany.id);
      // Ensure companies is an array before filtering
      const currentCompanies = Array.isArray(companies) ? companies : [];
      setCompanies(currentCompanies.filter(c => c.id !== selectedCompany.id));
      setShowDeleteModal(false);
      setSelectedCompany(null);
      
      toast({
        title: 'Berhasil',
        description: 'Perusahaan berhasil dihapus',
      });
    } catch (error) {
      console.error('Delete company error:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menghapus perusahaan',
        variant: 'destructive',
      });
    }
  };

  const openEditModal = (company: Company) => {
    setSelectedCompany(company);
    setFormData({
      code: company.code,
      name: company.name,
      description: company.description || '',
      isActive: company.isActive,
    });
    setShowEditModal(true);
  };

  const openDeleteModal = (company: Company) => {
    setSelectedCompany(company);
    setShowDeleteModal(true);
  };

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      description: '',
      isActive: true,
    });
  };

  const filteredCompanies = Array.isArray(companies) 
    ? companies.filter(company => {
        // Defensive checks for company properties
        const companyName = company?.name || '';
        const companyCode = company?.code || '';
        const isActive = company?.isActive ?? true;
        
        const matchesSearch = companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             companyCode.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesFilter = filterStatus === 'all' || 
                             (filterStatus === 'active' && isActive) ||
                             (filterStatus === 'inactive' && !isActive);
        
        return matchesSearch && matchesFilter;
      })
    : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-sm text-muted-foreground">Memuat data perusahaan...</p>
        </div>
      </div>
    );
  }

  // Show error state if there's an error and no companies loaded
  if (error && (!companies || companies.length === 0)) {
    return (
      <div className="flex items-center justify-center h-64">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-12">
            <div className="text-red-500 mb-4">
              <Building className="h-12 w-12 mx-auto" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Gagal Memuat Data
            </h3>
            <p className="text-gray-600 mb-4 text-sm">
              {error}
            </p>
            <Button onClick={loadCompanies} variant="outline">
              Coba Lagi
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Kelola Perusahaan</h1>
          <p className="text-gray-600 mt-1">
            Manajemen perusahaan dalam sistem Agrinova
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Tambah Perusahaan
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama atau kode perusahaan..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant={filterStatus === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('all')}
              >
                Semua
              </Button>
              <Button
                variant={filterStatus === 'active' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('active')}
              >
                Aktif
              </Button>
              <Button
                variant={filterStatus === 'inactive' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilterStatus('inactive')}
              >
                Tidak Aktif
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Companies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCompanies.map((company) => {
          // Defensive check for company data
          if (!company || typeof company !== 'object') {
            console.warn('Invalid company object:', company);
            return null;
          }
          
          return (
            <Card key={company.id || 'unknown'} className="hover:shadow-md transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Building className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{company.name || 'Nama tidak tersedia'}</CardTitle>
                    <p className="text-sm text-muted-foreground">{company.code || 'Kode tidak tersedia'}</p>
                  </div>
                </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => openEditModal(company)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={() => openDeleteModal(company)}
                    className="text-red-600"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Hapus
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <Badge variant={(company.isActive ?? true) ? "default" : "secondary"}>
                    {(company.isActive ?? true) ? 'Aktif' : 'Tidak Aktif'}
                  </Badge>
                </div>
                
                {company.description && (
                  <p className="text-sm text-gray-600 line-clamp-2">
                    {company.description}
                  </p>
                )}
                
                <div className="flex items-center text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3 mr-1" />
                  <ClientOnly fallback="Loading...">
                    Dibuat {company.createdAt ? formatDateSafe(company.createdAt) : 'Tanggal tidak tersedia'}
                  </ClientOnly>
                </div>
              </div>
            </CardContent>
          </Card>
          );
        }).filter(Boolean)}
      </div>

      {filteredCompanies.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <Building className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Tidak ada perusahaan
            </h3>
            <p className="text-gray-600 mb-4">
              {searchTerm || filterStatus !== 'all' 
                ? 'Tidak ditemukan perusahaan yang sesuai dengan filter'
                : 'Belum ada perusahaan yang terdaftar dalam sistem'
              }
            </p>
            {!searchTerm && filterStatus === 'all' && (
              <Button onClick={() => setShowCreateModal(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Tambah Perusahaan Pertama
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Pagination Info */}
      {pagination && filteredCompanies.length > 0 && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <div>
                Menampilkan {filteredCompanies.length} perusahaan dari {pagination.total} total
              </div>
              <div>
                Halaman {pagination.page} dari {pagination.pages} 
                {pagination.limit && ` (${pagination.limit} per halaman)`}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Company Modal */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Tambah Perusahaan Baru</DialogTitle>
            <DialogDescription>
              Masukkan informasi perusahaan yang akan ditambahkan ke sistem.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="code" className="text-right">
                Kode *
              </Label>
              <Input
                id="code"
                value={formData.code}
                onChange={(e) => setFormData({...formData, code: e.target.value})}
                className="col-span-3"
                placeholder="AGR001"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="name" className="text-right">
                Nama *
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="col-span-3"
                placeholder="PT Agrinova Sentosa"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="description" className="text-right">
                Deskripsi
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                className="col-span-3"
                placeholder="Deskripsi perusahaan (opsional)"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="isActive" className="text-right">
                Status Aktif
              </Label>
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({...formData, isActive: checked})}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateModal(false)}>
              Batal
            </Button>
            <Button onClick={handleCreateCompany}>
              Tambah Perusahaan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Company Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Perusahaan</DialogTitle>
            <DialogDescription>
              Perbarui informasi perusahaan.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-code" className="text-right">
                Kode *
              </Label>
              <Input
                id="edit-code"
                value={formData.code}
                onChange={(e) => setFormData({...formData, code: e.target.value})}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-name" className="text-right">
                Nama *
              </Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-description" className="text-right">
                Deskripsi
              </Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-isActive" className="text-right">
                Status Aktif
              </Label>
              <Switch
                id="edit-isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({...formData, isActive: checked})}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditModal(false)}>
              Batal
            </Button>
            <Button onClick={handleEditCompany}>
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Hapus Perusahaan</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus perusahaan{' '}
              <span className="font-semibold">{selectedCompany?.name}</span>?
              Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteModal(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleDeleteCompany}>
              Ya, Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CompaniesManagementPage() {
  return (
    <ProtectedRoute
      allowedRoles={['super_admin']}
      requiredPermissions={[PERMISSIONS.COMPANY_READ]}
    >
      <SuperAdminLayout
        title="Company Management"
        description="Manage companies and their organizational hierarchy"
        breadcrumbItems={[
          { label: 'Super Admin', href: '/dashboard/super-admin' },
          { label: 'Company Management' }
        ]}
      >
        <CompaniesManagementContent />
      </SuperAdminLayout>
    </ProtectedRoute>
  );
}