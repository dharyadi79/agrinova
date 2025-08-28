'use client';

import React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  MapPin, 
  Plus, 
  Search, 
  Edit, 
  Trash2,
  MoreHorizontal,
  Calendar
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
import { estateApiService, CreateEstateDto, UpdateEstateDto } from '@/lib/api/estate-api';
import { Estate, PERMISSIONS } from '@/types/auth';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

function EstatesManagementContent() {
  const { user } = useAuth();
  const [estates, setEstates] = useState<Estate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  
  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedEstate, setSelectedEstate] = useState<Estate | null>(null);
  
  // Form states
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    location: '',
    area: '',
    isActive: true,
  });
  
  const { toast } = useToast();

  useEffect(() => {
    if (user?.companyId) {
      loadEstates();
    }
  }, [user]);

  const loadEstates = async () => {
    if (!user?.companyId) return;

    try {
      const response = await estateApiService.getEstatesByCompany(user.companyId);
      if (response.success && response.data) {
        setEstates(Array.isArray(response.data) ? response.data : (response.data as any)?.data || []);
      } else {
        throw new Error(response.message || 'Gagal memuat data estate');
      }
    } catch (error) {
      console.error('Failed to load estates:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal memuat data estate',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEstate = async () => {
    if (!user?.companyId) return;

    try {
      if (!formData.code || !formData.name) {
        toast({
          title: 'Error',
          description: 'Kode dan nama estate wajib diisi',
          variant: 'destructive',
        });
        return;
      }

      const createData: CreateEstateDto = {
        code: formData.code,
        name: formData.name,
        description: formData.description || undefined,
        location: formData.location || undefined,
        area: formData.area ? parseFloat(formData.area) : undefined,
        companyId: user.companyId,
        isActive: formData.isActive,
      };

      const response = await estateApiService.createEstate(createData);
      
      if (response.success && response.data) {
        setEstates([...estates, response.data]);
        setShowCreateModal(false);
        resetForm();
        
        toast({
          title: 'Berhasil',
          description: 'Estate baru berhasil ditambahkan',
        });
      } else {
        throw new Error(response.message || 'Gagal menambahkan estate');
      }
    } catch (error) {
      console.error('Failed to create estate:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menambahkan estate',
        variant: 'destructive',
      });
    }
  };

  const handleEditEstate = async () => {
    if (!selectedEstate) return;

    try {
      const updateData: UpdateEstateDto = {
        code: formData.code,
        name: formData.name,
        description: formData.description || undefined,
        location: formData.location || undefined,
        area: formData.area ? parseFloat(formData.area) : undefined,
        isActive: formData.isActive,
      };

      const response = await estateApiService.updateEstate(selectedEstate.id, updateData);
      
      if (response.success && response.data) {
        setEstates(estates.map(e => e.id === selectedEstate.id ? response.data! : e));
        setShowEditModal(false);
        resetForm();
        setSelectedEstate(null);
        
        toast({
          title: 'Berhasil',
          description: 'Data estate berhasil diperbarui',
        });
      } else {
        throw new Error(response.message || 'Gagal memperbarui estate');
      }
    } catch (error) {
      console.error('Failed to update estate:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal memperbarui estate',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteEstate = async () => {
    if (!selectedEstate) return;

    try {
      const response = await estateApiService.deleteEstate(selectedEstate.id);
      
      if (response.success) {
        setEstates(estates.filter(e => e.id !== selectedEstate.id));
        setShowDeleteModal(false);
        setSelectedEstate(null);
        
        toast({
          title: 'Berhasil',
          description: response.data?.message || 'Estate berhasil dihapus',
        });
      } else {
        throw new Error(response.message || 'Gagal menghapus estate');
      }
    } catch (error) {
      console.error('Failed to delete estate:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menghapus estate',
        variant: 'destructive',
      });
    }
  };

  const openEditModal = (estate: Estate) => {
    setSelectedEstate(estate);
    setFormData({
      code: estate.code,
      name: estate.name,
      description: estate.description || '',
      location: estate.location || '',
      area: estate.area?.toString() || '',
      isActive: estate.isActive,
    });
    setShowEditModal(true);
  };

  const openDeleteModal = (estate: Estate) => {
    setSelectedEstate(estate);
    setShowDeleteModal(true);
  };

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      description: '',
      location: '',
      area: '',
      isActive: true,
    });
  };

  const filteredEstates = estates.filter(estate => {
    const matchesSearch = estate.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         estate.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         estate.location?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'all' || 
                         (filterStatus === 'active' && estate.isActive) ||
                         (filterStatus === 'inactive' && !estate.isActive);
    
    return matchesSearch && matchesFilter;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Kelola Estate</h1>
          <p className="text-gray-600 mt-1">
            Manajemen estate untuk {user?.company}
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Tambah Estate
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama, kode, atau lokasi estate..."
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

      {/* Estates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredEstates.map((estate) => (
          <Card key={estate.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <MapPin className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <CardTitle className="text-lg">{estate.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{estate.code}</p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => openEditModal(estate)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={() => openDeleteModal(estate)}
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
                  <Badge variant={estate.isActive ? "default" : "secondary"}>
                    {estate.isActive ? 'Aktif' : 'Tidak Aktif'}
                  </Badge>
                </div>
                
                {estate.location && (
                  <div>
                    <span className="text-sm text-muted-foreground">Lokasi:</span>
                    <p className="text-sm font-medium">{estate.location}</p>
                  </div>
                )}
                
                {estate.area && (
                  <div>
                    <span className="text-sm text-muted-foreground">Luas:</span>
                    <p className="text-sm font-medium">{estate.area.toLocaleString('id-ID')} ha</p>
                  </div>
                )}
                
                {estate.description && (
                  <p className="text-sm text-gray-600 line-clamp-2">
                    {estate.description}
                  </p>
                )}
                
                <div className="flex items-center text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3 mr-1" />
                  Dibuat {new Date(estate.createdAt).toLocaleDateString('id-ID')}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredEstates.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <MapPin className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Tidak ada estate
            </h3>
            <p className="text-gray-600 mb-4">
              {searchTerm || filterStatus !== 'all' 
                ? 'Tidak ditemukan estate yang sesuai dengan filter'
                : 'Belum ada estate yang terdaftar'
              }
            </p>
            {!searchTerm && filterStatus === 'all' && (
              <Button onClick={() => setShowCreateModal(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Tambah Estate Pertama
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Estate Modal */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Tambah Estate Baru</DialogTitle>
            <DialogDescription>
              Masukkan informasi estate yang akan ditambahkan.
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
                placeholder="SJ001"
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
                placeholder="Estate Sawit Jaya"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="location" className="text-right">
                Lokasi
              </Label>
              <Input
                id="location"
                value={formData.location}
                onChange={(e) => setFormData({...formData, location: e.target.value})}
                className="col-span-3"
                placeholder="Riau, Indonesia"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="area" className="text-right">
                Luas (ha)
              </Label>
              <Input
                id="area"
                type="number"
                value={formData.area}
                onChange={(e) => setFormData({...formData, area: e.target.value})}
                className="col-span-3"
                placeholder="5000"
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
                placeholder="Deskripsi estate (opsional)"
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
            <Button onClick={handleCreateEstate}>
              Tambah Estate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Estate Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Estate</DialogTitle>
            <DialogDescription>
              Perbarui informasi estate.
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
              <Label htmlFor="edit-location" className="text-right">
                Lokasi
              </Label>
              <Input
                id="edit-location"
                value={formData.location}
                onChange={(e) => setFormData({...formData, location: e.target.value})}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="edit-area" className="text-right">
                Luas (ha)
              </Label>
              <Input
                id="edit-area"
                type="number"
                value={formData.area}
                onChange={(e) => setFormData({...formData, area: e.target.value})}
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
            <Button onClick={handleEditEstate}>
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Hapus Estate</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus estate{' '}
              <span className="font-semibold">{selectedEstate?.name}</span>?
              Tindakan ini tidak dapat dibatalkan dan akan menghapus semua divisi dan blok dalam estate ini.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteModal(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleDeleteEstate}>
              Ya, Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function EstatesManagementPage() {
  return (
    <ProtectedRoute
      allowedRoles={['company_admin']}
      requiredPermissions={[PERMISSIONS.ESTATE_READ]}
    >
      <DashboardLayout
        title="Kelola Estate"
        description="Manajemen estate dalam perusahaan"
        breadcrumbItems={[
          { label: 'Company Admin', href: '/dashboard/company-admin' },
          { label: 'Kelola Estate' }
        ]}
      >
        <EstatesManagementContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}