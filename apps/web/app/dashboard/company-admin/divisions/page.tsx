'use client';

import React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Grid3x3, 
  Plus, 
  Search, 
  Edit, 
  Trash2,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { mockCompanyDataService } from '@/lib/data/mock-company-data';
import { Divisi, Estate, PERMISSIONS } from '@/types/auth';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { DashboardLayout } from '@/components/layout/dashboard-layout';

function DivisionsManagementContent() {
  const { user } = useAuth();
  const [divisions, setDivisions] = useState<Divisi[]>([]);
  const [estates, setEstates] = useState<Estate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [filterEstate, setFilterEstate] = useState<string>('all');
  
  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedDivision, setSelectedDivision] = useState<Divisi | null>(null);
  
  // Form states
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    estateId: '',
    area: '',
    isActive: true,
  });
  
  const { toast } = useToast();

  useEffect(() => {
    if (user?.companyId) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user?.companyId) return;

    try {
      const [divisionsData, estatesData] = await Promise.all([
        mockCompanyDataService.getDivisionsByCompany(user.companyId),
        mockCompanyDataService.getEstatesByCompany(user.companyId)
      ]);
      
      setDivisions(divisionsData);
      setEstates(estatesData);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal memuat data divisi',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDivision = async () => {
    if (!user?.companyId) return;

    try {
      if (!formData.code || !formData.name || !formData.estateId) {
        toast({
          title: 'Error',
          description: 'Kode, nama, dan estate wajib diisi',
          variant: 'destructive',
        });
        return;
      }

      const newDivision = await mockCompanyDataService.createDivision({
        ...formData,
        area: formData.area ? parseFloat(formData.area) : undefined,
      } as any);

      setDivisions([...divisions, newDivision]);
      setShowCreateModal(false);
      resetForm();
      
      toast({
        title: 'Berhasil',
        description: 'Divisi baru berhasil ditambahkan',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menambahkan divisi',
        variant: 'destructive',
      });
    }
  };

  const handleEditDivision = async () => {
    if (!selectedDivision) return;

    try {
      const updatedDivision = await mockCompanyDataService.updateDivision(selectedDivision.id, {
        ...formData,
        area: formData.area ? parseFloat(formData.area) : undefined,
      });

      setDivisions(divisions.map(d => d.id === selectedDivision.id ? updatedDivision : d));
      setShowEditModal(false);
      resetForm();
      setSelectedDivision(null);
      
      toast({
        title: 'Berhasil',
        description: 'Data divisi berhasil diperbarui',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal memperbarui divisi',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteDivision = async () => {
    if (!selectedDivision) return;

    try {
      await mockCompanyDataService.deleteDivision(selectedDivision.id);
      setDivisions(divisions.filter(d => d.id !== selectedDivision.id));
      setShowDeleteModal(false);
      setSelectedDivision(null);
      
      toast({
        title: 'Berhasil',
        description: 'Divisi berhasil dihapus',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Gagal menghapus divisi',
        variant: 'destructive',
      });
    }
  };

  const openEditModal = (division: Divisi) => {
    setSelectedDivision(division);
    setFormData({
      code: division.code,
      name: division.name,
      description: division.description || '',
      estateId: division.estateId,
      area: division.area?.toString() || '',
      isActive: division.isActive,
    });
    setShowEditModal(true);
  };

  const openDeleteModal = (division: Divisi) => {
    setSelectedDivision(division);
    setShowDeleteModal(true);
  };

  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      description: '',
      estateId: '',
      area: '',
      isActive: true,
    });
  };

  const getEstateName = (estateId: string) => {
    const estate = estates.find(e => e.id === estateId);
    return estate ? estate.name : 'Unknown Estate';
  };

  const filteredDivisions = divisions.filter(division => {
    const matchesSearch = division.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         division.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         getEstateName(division.estateId).toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === 'all' || 
                         (filterStatus === 'active' && division.isActive) ||
                         (filterStatus === 'inactive' && !division.isActive);
    const matchesEstate = filterEstate === 'all' || division.estateId === filterEstate;
    
    return matchesSearch && matchesFilter && matchesEstate;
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
          <h1 className="text-3xl font-bold text-gray-900">Kelola Divisi</h1>
          <p className="text-gray-600 mt-1">
            Manajemen divisi untuk {user?.company}
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Tambah Divisi
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama, kode, atau estate divisi..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Select value={filterEstate} onValueChange={setFilterEstate}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Semua Estate" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Estate</SelectItem>
                  {estates.map(estate => (
                    <SelectItem key={estate.id} value={estate.id}>
                      {estate.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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

      {/* Divisions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDivisions.map((division) => (
          <Card key={division.id} className="hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Grid3x3 className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <CardTitle className="text-lg">{division.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{division.code}</p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => openEditModal(division)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={() => openDeleteModal(division)}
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
                  <Badge variant={division.isActive ? "default" : "secondary"}>
                    {division.isActive ? 'Aktif' : 'Tidak Aktif'}
                  </Badge>
                </div>
                
                <div>
                  <span className="text-sm text-muted-foreground">Estate:</span>
                  <p className="text-sm font-medium flex items-center">
                    <MapPin className="h-3 w-3 mr-1" />
                    {getEstateName(division.estateId)}
                  </p>
                </div>
                
                {division.area && (
                  <div>
                    <span className="text-sm text-muted-foreground">Luas:</span>
                    <p className="text-sm font-medium">{division.area.toLocaleString('id-ID')} ha</p>
                  </div>
                )}
                
                {division.description && (
                  <p className="text-sm text-gray-600 line-clamp-2">
                    {division.description}
                  </p>
                )}
                
                <div className="flex items-center text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3 mr-1" />
                  Dibuat {new Date(division.createdAt).toLocaleDateString('id-ID')}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredDivisions.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <Grid3x3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Tidak ada divisi
            </h3>
            <p className="text-gray-600 mb-4">
              {searchTerm || filterStatus !== 'all' || filterEstate !== 'all'
                ? 'Tidak ditemukan divisi yang sesuai dengan filter'
                : 'Belum ada divisi yang terdaftar'
              }
            </p>
            {!searchTerm && filterStatus === 'all' && filterEstate === 'all' && (
              <Button onClick={() => setShowCreateModal(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Tambah Divisi Pertama
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Division Modal */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Tambah Divisi Baru</DialogTitle>
            <DialogDescription>
              Masukkan informasi divisi yang akan ditambahkan.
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
                placeholder="DIV001"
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
                placeholder="Divisi Utara"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="estateId" className="text-right">
                Estate *
              </Label>
              <Select value={formData.estateId} onValueChange={(value) => setFormData({...formData, estateId: value})}>
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Pilih Estate" />
                </SelectTrigger>
                <SelectContent>
                  {estates.map(estate => (
                    <SelectItem key={estate.id} value={estate.id}>
                      {estate.name} ({estate.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                placeholder="500"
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
                placeholder="Deskripsi divisi (opsional)"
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
            <Button onClick={handleCreateDivision}>
              Tambah Divisi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Division Modal */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Divisi</DialogTitle>
            <DialogDescription>
              Perbarui informasi divisi.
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
              <Label htmlFor="edit-estateId" className="text-right">
                Estate *
              </Label>
              <Select value={formData.estateId} onValueChange={(value) => setFormData({...formData, estateId: value})}>
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Pilih Estate" />
                </SelectTrigger>
                <SelectContent>
                  {estates.map(estate => (
                    <SelectItem key={estate.id} value={estate.id}>
                      {estate.name} ({estate.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
            <Button onClick={handleEditDivision}>
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Hapus Divisi</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus divisi{' '}
              <span className="font-semibold">{selectedDivision?.name}</span>?
              Tindakan ini tidak dapat dibatalkan dan akan menghapus semua blok dalam divisi ini.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteModal(false)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleDeleteDivision}>
              Ya, Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DivisionsManagementPage() {
  return (
    <ProtectedRoute
      allowedRoles={['company_admin']}
      requiredPermissions={[PERMISSIONS.DIVISI_READ]}
    >
      <DashboardLayout
        title="Kelola Divisi"
        description="Manajemen divisi dalam perusahaan"
        breadcrumbItems={[
          { label: 'Company Admin', href: '/dashboard/company-admin' },
          { label: 'Kelola Divisi' }
        ]}
      >
        <DivisionsManagementContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}