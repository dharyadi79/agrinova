'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { CompanyAdminDashboardLayout } from '@/components/layouts/role-layouts/CompanyAdminDashboardLayout';
import { ManagerDashboardLayout } from '@/components/layouts/role-layouts/ManagerDashboardLayout';
import { AsistenDashboardLayout } from '@/components/layouts/role-layouts/AsistenDashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { EmployeeForm } from '@/components/dashboard/employee-form';
import { useDivisions } from '@/features/master-data/hooks/useDivisions';
import {
  Plus,
  Search,
  MoreHorizontal,
  UserCheck,
  Edit,
  Eye,
  Trash2,
  Users,
  Briefcase,
  Filter,
  UserCog,
  Building,
  Phone,
  MapPin,
  Calendar,
  TrendingUp,
} from 'lucide-react';
import {
  Employee,
  EmployeeType,
  EmployeeFilters,
  EmployeeAPI,
  CreateEmployeeRequest,
  UpdateEmployeeRequest,
  EMPLOYEE_TYPE_LABELS,
} from '@/lib/api/employee-api';

type DashboardLayoutProps = {
  children: React.ReactNode;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  breadcrumbItems?: Array<{ label: string; href?: string }>;
};

function getRoleLayout(role?: string): React.ComponentType<DashboardLayoutProps> {
  switch (role) {
    case 'MANAGER':
      return ManagerDashboardLayout;
    case 'ASISTEN':
      return AsistenDashboardLayout;
    case 'COMPANY_ADMIN':
    default:
      return CompanyAdminDashboardLayout;
  }
}

export function WorkersDashboard() {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [employeeTypeFilter, setEmployeeTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [divisionFilter, setDivisionFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [statistics, setStatistics] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [viewingEmployee, setViewingEmployee] = useState<Employee | null>(null);

  const companyId =
    user?.companyId ||
    (user as any)?.company?.id ||
    (user as any)?.companies?.[0]?.id ||
    (user as any)?.assignedCompanies?.[0];

  const canManageWorkers = ['COMPANY_ADMIN', 'MANAGER', 'ASISTEN'].includes(user?.role || '');
  const canAddWorkers = ['COMPANY_ADMIN', 'MANAGER'].includes(user?.role || '');
  const LayoutComponent = getRoleLayout(user?.role);
  const { divisions } = useDivisions(companyId ? { companyId } : { companyId: '' });

  const divisionNameByCompanyAndID = useMemo(() => {
    const map = new Map<string, string>();

    for (const division of divisions || []) {
      const divisionCompanyId = division.companyId || division.estate?.company?.id;
      if (!divisionCompanyId) {
        continue;
      }

      map.set(`${divisionCompanyId}:${division.id}`, division.name);
    }

    return map;
  }, [divisions]);

  const getDivisionNameByEmployee = useCallback((employee: Employee) => {
    if (!employee.divisionId) {
      return '-';
    }

    return divisionNameByCompanyAndID.get(`${employee.companyId}:${employee.divisionId}`) || '-';
  }, [divisionNameByCompanyAndID]);

  const divisionOptions = useMemo(() => {
    return Array.from(divisionNameByCompanyAndID.entries())
      .map(([key, name]) => ({ key, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [divisionNameByCompanyAndID]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const filters: EmployeeFilters = {
        page: 1,
        limit: 200,
        sortBy: 'fullName',
        sortOrder: 'asc',
      };

      const [employeesData, statsData] = await Promise.all([
        EmployeeAPI.getEmployees(filters),
        EmployeeAPI.getEmployeeStatistics(),
      ]);

      setEmployees(Array.isArray(employeesData?.data) ? employeesData.data : []);
      setStatistics(statsData || {});
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data karyawan');
      toast.error('Gagal memuat data karyawan');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredEmployees = useMemo(() => {
    if (!Array.isArray(employees)) {
      return [];
    }

    return employees.filter((employee) => {
      const divisionName = getDivisionNameByEmployee(employee).toLowerCase();
      const matchesSearch =
        (employee.fullName?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (employee.employeeId?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (employee.position?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        (employee.department?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
        divisionName.includes(searchTerm.toLowerCase());

      const matchesType = employeeTypeFilter === 'all' || employee.employeeType === employeeTypeFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && employee.isActive) ||
        (statusFilter === 'inactive' && !employee.isActive);
      const matchesDepartment = departmentFilter === 'all' || employee.department === departmentFilter;
      const employeeDivisionKey = employee.divisionId ? `${employee.companyId}:${employee.divisionId}` : '';
      const matchesDivision = divisionFilter === 'all' || employeeDivisionKey === divisionFilter;

      return matchesSearch && matchesType && matchesStatus && matchesDepartment && matchesDivision;
    });
  }, [employees, searchTerm, employeeTypeFilter, statusFilter, departmentFilter, divisionFilter, getDivisionNameByEmployee]);

  const departments = useMemo(() => {
    if (!Array.isArray(employees)) {
      return [];
    }

    const uniqueDepts = [...new Set(employees.map((e) => e?.department).filter(Boolean))];
    return uniqueDepts.sort();
  }, [employees]);

  const openCreateForm = () => {
    setSelectedEmployee(null);
    setIsFormOpen(true);
  };

  const openEditForm = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setSelectedEmployee(null);
  };

  const handleSubmitEmployee = async (data: CreateEmployeeRequest | UpdateEmployeeRequest) => {
    try {
      setSubmitting(true);

      if (selectedEmployee) {
        await EmployeeAPI.updateEmployee(selectedEmployee.id, data);
        toast.success('Data karyawan berhasil diperbarui');
      } else {
        if (!companyId) {
          throw new Error('Konteks perusahaan tidak ditemukan untuk akun ini');
        }

        const createData = data as CreateEmployeeRequest;
        if (!createData.employeeId || !createData.fullName) {
          throw new Error('ID karyawan dan nama lengkap wajib diisi');
        }

        await EmployeeAPI.createEmployee({
          ...createData,
          companyId,
        });
        toast.success('Karyawan berhasil ditambahkan');
      }

      closeForm();
      await fetchData();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan data karyawan');
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEmployee = async (employeeId: string) => {
    try {
      await EmployeeAPI.deleteEmployee(employeeId);
      toast.success('Karyawan berhasil dihapus');
      await fetchData();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menghapus karyawan');
    }
  };

  const getEmployeeTypeBadgeVariant = (type: EmployeeType) => {
    const variants: Record<EmployeeType, 'default' | 'secondary' | 'outline' | 'destructive'> = {
      BULANAN: 'default',
      KHT: 'secondary',
      BORONGAN: 'outline',
      KHL: 'destructive',
    };
    return variants[type] || 'outline';
  };

  if (error) {
    return (
      <LayoutComponent
        title="Manajemen Karyawan"
        description="Kelola data karyawan perusahaan"
      >
        <Card>
          <CardContent className="p-6">
            <div className="text-center text-red-600">
              <p>Terjadi kesalahan saat memuat data karyawan: {error}</p>
              <Button onClick={fetchData} className="mt-4" variant="outline">
                Coba Lagi
              </Button>
            </div>
          </CardContent>
        </Card>
      </LayoutComponent>
    );
  }

  return (
    <LayoutComponent
      title="Manajemen Karyawan"
      description="Kelola data karyawan perusahaan"
      breadcrumbItems={[{ label: 'Karyawan', href: '/employees' }]}
    >
      <div className="space-y-6">
        {canAddWorkers && (
          <div className="flex justify-end">
            <Button onClick={openCreateForm}>
              <Plus className="h-4 w-4 mr-2" />
              Tambah Karyawan
            </Button>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Karyawan</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? <Skeleton className="h-8 w-16" /> : statistics?.total || employees.length}
              </div>
              <p className="text-xs text-muted-foreground">Semua karyawan terdaftar</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Karyawan Aktif</CardTitle>
              <UserCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  statistics?.active || employees.filter((e) => e?.isActive).length
                )}
              </div>
              <p className="text-xs text-muted-foreground">Karyawan aktif saat ini</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rekrutmen Baru</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? <Skeleton className="h-8 w-16" /> : statistics?.recentHires || 0}
              </div>
              <p className="text-xs text-muted-foreground">30 hari terakhir</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Departemen</CardTitle>
              <Building className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? <Skeleton className="h-8 w-16" /> : departments.length}
              </div>
              <p className="text-xs text-muted-foreground">Jumlah departemen aktif</p>
            </CardContent>
          </Card>
        </div>

        {statistics?.byType && (
          <Card>
            <CardHeader>
              <CardTitle>Distribusi Karyawan per Jenis</CardTitle>
              <CardDescription>Ringkasan jumlah karyawan berdasarkan jenis kepegawaian</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Object.entries(statistics.byType).map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="text-sm font-medium">{EMPLOYEE_TYPE_LABELS[type as EmployeeType] || type}</p>
                      <p className="text-2xl font-bold">{Number(count)}</p>
                    </div>
                    <Badge variant={getEmployeeTypeBadgeVariant(type as EmployeeType)}>
                      {type}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Direktori Karyawan</CardTitle>
            <CardDescription>Lihat dan kelola seluruh karyawan di perusahaan Anda</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-1 items-center space-x-2">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Cari karyawan..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <select
                    value={employeeTypeFilter}
                    onChange={(e) => setEmployeeTypeFilter(e.target.value)}
                    className="px-3 py-2 border border-input bg-background rounded-md text-sm"
                  >
                    <option value="all">Semua Jenis</option>
                    {Object.entries(EMPLOYEE_TYPE_LABELS).map(([type, label]) => (
                      <option key={type} value={type}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="px-3 py-2 border border-input bg-background rounded-md text-sm"
                  >
                    <option value="all">Semua Departemen</option>
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                  <select
                    value={divisionFilter}
                    onChange={(e) => setDivisionFilter(e.target.value)}
                    className="px-3 py-2 border border-input bg-background rounded-md text-sm"
                  >
                    <option value="all">Semua Divisi</option>
                    {divisionOptions.map((division) => (
                      <option key={division.key} value={division.key}>
                        {division.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                    className="px-3 py-2 border border-input bg-background rounded-md text-sm"
                  >
                    <option value="all">Semua Status</option>
                    <option value="active">Aktif Saja</option>
                    <option value="inactive">Nonaktif Saja</option>
                  </select>
                </div>
              </div>
              <Button onClick={fetchData} variant="outline">
                <UserCog className="h-4 w-4 mr-2" />
                Muat Ulang
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6">
                <div className="space-y-3">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID Karyawan</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>Jenis</TableHead>
                    <TableHead>Departemen</TableHead>
                    <TableHead>Divisi</TableHead>
                    <TableHead>Posisi</TableHead>
                    <TableHead>Kontak</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tanggal Masuk</TableHead>
                    {canManageWorkers && <TableHead className="text-right">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEmployees.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManageWorkers ? 10 : 9} className="text-center py-8 text-muted-foreground">
                        {searchTerm || employeeTypeFilter !== 'all' || statusFilter !== 'all' || departmentFilter !== 'all' || divisionFilter !== 'all'
                          ? 'Tidak ada karyawan yang sesuai filter'
                          : 'Belum ada data karyawan'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredEmployees.map((employee) => (
                      <TableRow key={employee.id}>
                        <TableCell className="font-medium">{employee.employeeId}</TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{employee.fullName}</div>
                            {employee.address && (
                              <div className="flex items-center text-xs text-muted-foreground mt-1">
                                <MapPin className="h-3 w-3 mr-1" />
                                {employee.address.length > 30 ? `${employee.address.substring(0, 30)}...` : employee.address}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getEmployeeTypeBadgeVariant(employee.employeeType)}>
                            {EMPLOYEE_TYPE_LABELS[employee.employeeType]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <Building className="h-4 w-4 mr-2 text-muted-foreground" />
                            {employee.department || '-'}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <Building className="h-4 w-4 mr-2 text-muted-foreground" />
                            {getDivisionNameByEmployee(employee)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <Briefcase className="h-4 w-4 mr-2 text-muted-foreground" />
                            {employee.position || '-'}
                          </div>
                        </TableCell>
                        <TableCell>
                          {employee.phone ? (
                            <div className="flex items-center">
                              <Phone className="h-4 w-4 mr-2 text-muted-foreground" />
                              {employee.phone}
                            </div>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={employee.isActive ? 'default' : 'secondary'}>
                            {employee.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                            {employee.hireDate
                              ? new Date(employee.hireDate).toLocaleDateString('id-ID')
                              : new Date(employee.createdAt).toLocaleDateString('id-ID')}
                          </div>
                        </TableCell>
                        {canManageWorkers && (
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <span className="sr-only">Buka menu</span>
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                                <DropdownMenuItem onClick={() => setViewingEmployee(employee)}>
                                  <Eye className="mr-2 h-4 w-4" />
                                  Lihat Detail
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => openEditForm(employee)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Ubah Karyawan
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {user?.role === 'COMPANY_ADMIN' && (
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <DropdownMenuItem className="text-red-600" onSelect={(e) => e.preventDefault()}>
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Hapus Karyawan
                                      </DropdownMenuItem>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Hapus Karyawan</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          Hapus "{employee.fullName}"? Data akan dinonaktifkan (soft delete).
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>Batal</AlertDialogCancel>
                                        <AlertDialogAction
                                          onClick={() => handleDeleteEmployee(employee.id)}
                                          className="bg-red-600 hover:bg-red-700"
                                        >
                                          Ya, Hapus
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) {
            setSelectedEmployee(null);
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedEmployee ? 'Ubah Karyawan' : 'Tambah Karyawan'}</DialogTitle>
            <DialogDescription>
              {selectedEmployee
                ? 'Perbarui informasi karyawan'
                : 'Lengkapi data karyawan untuk membuat entri baru'}
            </DialogDescription>
          </DialogHeader>
          <EmployeeForm
            employee={selectedEmployee || undefined}
            companyId={selectedEmployee?.companyId || companyId}
            onSubmit={handleSubmitEmployee}
            onCancel={closeForm}
            isLoading={submitting}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewingEmployee} onOpenChange={(open) => !open && setViewingEmployee(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Detail Karyawan</DialogTitle>
            <DialogDescription>Informasi karyawan (hanya baca)</DialogDescription>
          </DialogHeader>
          {viewingEmployee && (
            <div className="space-y-3 text-sm">
              <div><strong>ID:</strong> {viewingEmployee.employeeId}</div>
              <div><strong>Nama:</strong> {viewingEmployee.fullName}</div>
              <div><strong>Jenis:</strong> {EMPLOYEE_TYPE_LABELS[viewingEmployee.employeeType]}</div>
              <div><strong>Posisi:</strong> {viewingEmployee.position || '-'}</div>
              <div><strong>Departemen:</strong> {viewingEmployee.department || '-'}</div>
              <div><strong>Divisi:</strong> {getDivisionNameByEmployee(viewingEmployee)}</div>
              <div><strong>Telepon:</strong> {viewingEmployee.phone || '-'}</div>
              <div><strong>Alamat:</strong> {viewingEmployee.address || '-'}</div>
              <div><strong>Status:</strong> {viewingEmployee.isActive ? 'Aktif' : 'Nonaktif'}</div>
              <div><strong>Dibuat:</strong> {new Date(viewingEmployee.createdAt).toLocaleString('id-ID')}</div>
              <div><strong>Diperbarui:</strong> {new Date(viewingEmployee.updatedAt).toLocaleString('id-ID')}</div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </LayoutComponent>
  );
}
